"""앱스토어 버전의 아이폰 스크린샷을 폴더의 그림으로 바꾼다 (App Store Connect API, 자산 보관함).

새 그림이 모두 정상 처리된 뒤에만 기존 그림을 자리에서 뺀다. 기존 그림은 보관함에 남는다.
사용: python upload_screenshots.py <앱 ID> <버전> <폴더>
"""
import glob, os, sys, time
import jwt, requests

APP, VERSION, FOLDER = sys.argv[1:4]
SIZE = (1206, 2622)
BASE = "https://api.appstoreconnect.apple.com"


def private_key():
    """Codemagic은 키를 그대로, 파일 경로(@file:)로, 또는 줄바꿈을 \\n으로 바꿔 넘길 수 있다."""
    k = os.environ["APP_STORE_CONNECT_PRIVATE_KEY"].strip().strip("'\"")
    path = k.removeprefix("@file:")
    if not k.startswith("-----") and len(path) < 500 and os.path.exists(os.path.expanduser(path)):
        k = open(os.path.expanduser(path)).read().strip()
    k = k.replace("\\n", "\n")
    if k.startswith("-----BEGIN") and "\n" not in k:
        head, body, tail = k.split("-----")[1], k.split("-----")[2], k.split("-----")[3]
        k = f"-----{head}-----\n" + "\n".join(body.split()) + f"\n-----{tail}-----"
    if not k.startswith("-----BEGIN"):
        sys.exit(f"키 형식을 알 수 없음: 길이 {len(k)}, 줄 {k.count(chr(10)) + 1}, @로 시작 {k.startswith('@')}")
    return k + "\n"


KEY = private_key()


def api(method, path, body=None, params=None):
    now = int(time.time())
    token = jwt.encode(
        {"iss": os.environ["APP_STORE_CONNECT_ISSUER_ID"], "iat": now, "exp": now + 600, "aud": "appstoreconnect-v1"},
        KEY, algorithm="ES256",
        headers={"kid": os.environ["APP_STORE_CONNECT_KEY_IDENTIFIER"]})
    r = requests.request(method, BASE + path, json=body, params=params, timeout=60,
                         headers={"Authorization": "Bearer " + token})
    if not r.ok:
        sys.exit(f"{method} {path} -> {r.status_code}\n{r.text[:1500]}")
    return r.json() if r.content else None


def placements(loc, group=None):
    params = {"filter[placementType]": "APP_SCREENSHOT", "sort": "placementGroupPosition", "include": "image", "limit": 50}
    if group:
        params["filter[placementGroup]"] = group
    d = api("GET", f"/v1/appStoreVersionLocalizations/{loc}/placements", params=params)
    images = {i["id"]: i["attributes"] for i in d.get("included", [])}
    out = []
    for p in d["data"]:
        image = p["relationships"]["image"]["data"]["id"]
        out.append({"id": p["id"], "group": p["attributes"]["placementGroup"], "image": image, **images.get(image, {})})
    return out


def upload(library, path):
    data = open(path, "rb").read()
    name = os.path.basename(path)
    image = api("POST", "/v1/appAssetLibraryImages", {"data": {
        "type": "appAssetLibraryImages",
        "attributes": {"fileName": name, "fileSize": len(data), "category": "APP_SCREENSHOTS_AND_PREVIEWS",
                       "referenceName": f"{VERSION} {name}"},
        "relationships": {"assetLibrary": {"data": {"type": "appAssetLibraries", "id": library}}}}})["data"]
    for op in image["attributes"]["uploadOperations"]:
        part = data[op["offset"]:op["offset"] + op["length"]]
        requests.request(op["method"], op["url"], data=part, timeout=120,
                         headers={h["name"]: h["value"] for h in op["requestHeaders"]}).raise_for_status()
    api("PATCH", f"/v1/appAssetLibraryImages/{image['id']}", {"data": {
        "type": "appAssetLibraryImages", "id": image["id"], "attributes": {"uploaded": True}}})
    return image["id"]


def wait(image):
    for _ in range(60):
        a = api("GET", f"/v1/appAssetLibraryImages/{image}")["data"]["attributes"]
        if a["state"] == "PREPARE_FOR_SUBMISSION":
            got = (a["imageAsset"]["width"], a["imageAsset"]["height"])
            if got != SIZE:
                sys.exit(f"{a['fileName']}: 크기 {got}")
            return
        if a["state"] == "FAILED":
            sys.exit(f"{a['fileName']}: {a['stateDetails']}")
        time.sleep(5)
    sys.exit("처리가 끝나지 않음")


def place(loc, group, image):
    return api("POST", "/v1/appAssetLibraryPlacements", {"data": {
        "type": "appAssetLibraryPlacements",
        "attributes": {"placementType": "APP_SCREENSHOT", "placementGroup": group},
        "relationships": {
            "image": {"data": {"type": "appAssetLibraryImages", "id": image}},
            "appStoreVersionLocalization": {"data": {"type": "appStoreVersionLocalizations", "id": loc}}}}})["data"]["id"]


files = sorted(glob.glob(os.path.join(FOLDER, "*.png")))
assert 1 <= len(files) <= 10, files
version = api("GET", f"/v1/apps/{APP}/appStoreVersions", params={"filter[versionString]": VERSION, "filter[platform]": "IOS"})["data"]
assert len(version) == 1, version
locs = api("GET", f"/v1/appStoreVersions/{version[0]['id']}/appStoreVersionLocalizations")["data"]
loc = next(l["id"] for l in locs if l["attributes"]["locale"] == "ko")

before = placements(loc)
for p in before:
    a = p.get("imageAsset") or {}
    print("지금:", p["group"], p.get("fileName"), a.get("width"), a.get("height"))
groups = {p["group"] for p in before if p.get("imageAsset") and (p["imageAsset"]["width"], p["imageAsset"]["height"]) == SIZE}
assert len(groups) == 1, groups
group = groups.pop()
old = [p for p in before if p["group"] == group]

library = api("GET", f"/v1/apps/{APP}/assetLibrary")["data"]["id"]
images = [upload(library, f) for f in files]
for i in images:
    wait(i)
print("새 그림 처리 완료:", len(images))

room = max(0, 10 - len(old))
new = [place(loc, group, i) for i in images[:room]]
assert room, "빈 자리가 없음"
for p in old:
    api("DELETE", f"/v1/appAssetLibraryPlacements/{p['id']}")
new += [place(loc, group, i) for i in images[room:]]
api("POST", "/v1/appAssetLibraryPlacementOrderingRequests", {"data": {
    "type": "appAssetLibraryPlacementOrderingRequests", "attributes": {"placementGroup": group},
    "relationships": {
        "orderedPlacements": {"data": [{"type": "appAssetLibraryPlacements", "id": i} for i in new]},
        "appStoreVersionLocalization": {"data": {"type": "appStoreVersionLocalizations", "id": loc}}}}})

after = [p["image"] for p in placements(loc, group)]
assert after == images, (after, images)
print("완료:", group, [os.path.basename(f) for f in files])
