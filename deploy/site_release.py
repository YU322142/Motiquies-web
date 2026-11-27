"""Package the public Motiquies site and publish it on a Linux server."""

import argparse
import os
import re
import shutil
import sys
import tarfile
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urljoin, urlsplit


PUBLIC_PAGES = (
    "index.html", "server.html", "404.html",
    "server-mods.html", "server-history.html", "server-thanks.html",
    "server-rules.html", "server-download.html", "server-help.html", "server-join.html",
    "help/launcher-import.html", "help/migrator.html",
    "help/asking-for-help.html", "help/distant-horizons.html",
)
SITE_FILES = set(PUBLIC_PAGES) | {
    "robots.txt", "sitemap.xml", "sitemap-mc-yzstu.xml", "sitemap-motiquies-com.xml",
}
CATALOG_FILES = {"catalog.js", "client-history.json", "curated-links.js"}
ASSET_EXTENSIONS = {".css", ".js", ".jpg", ".jpeg", ".png", ".svg", ".txt", ".webp", ".woff2", ".md"}
MAX_RELEASE_SIZE = 128 * 1024 * 1024
REVISION = re.compile(r"[0-9a-f]{40}")
LOCAL_ORIGIN = "https://motiquies.invalid"


def is_public_file(name):
    path = PurePosixPath(name)
    if (
        path.as_posix() != name or path.is_absolute() or "\\" in name or ":" in name
        or any(part.startswith(".") for part in path.parts)
    ):
        return False
    if name in SITE_FILES:
        return True
    if len(path.parts) < 2 or path.parts[0] != "assets":
        return False
    if path.parts[1] == "mod-catalog":
        if len(path.parts) == 3:
            return path.name in CATALOG_FILES
        if path.parts[2] != "icons":
            return False
    return path.suffix in ASSET_EXTENSIONS


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.base = ""
        self.references = []
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == "base":
            self.base = attrs.get("href", "")
            return
        for attribute in ("href", "src", "data-href", "data-src"):
            if attrs.get(attribute):
                self.references.append(attrs[attribute])


def validate_site(site_root, downloads=None):
    missing = [name for name in sorted(SITE_FILES) if not (site_root / name).is_file()]
    for name in PUBLIC_PAGES:
        page_path = site_root / name
        if not page_path.is_file():
            continue
        page = Page(page_path)
        base = urljoin(f"{LOCAL_ORIGIN}/{name}", page.base)
        for reference in page.references:
            url = urlsplit(urljoin(base, reference))
            if url.netloc != urlsplit(LOCAL_ORIGIN).netloc or not url.path:
                continue
            local = unquote(url.path).lstrip("/")
            if "\\" in local or ":" in local or ".." in PurePosixPath(local).parts:
                missing.append(f"{name}: invalid local path {local}")
                continue
            if local.startswith("downloads/"):
                if downloads is None:
                    continue
                match = PurePosixPath(local)
                if len(match.parts) != 2 or match.suffix.lower() not in {".zip", ".sha256"}:
                    missing.append(f"{name}: invalid download path {local}")
                    continue
                target = downloads / match.name
            else:
                target = site_root / local
                if target.is_dir():
                    target /= "index.html"
            if not target.is_file():
                missing.append(f"{name}: {local}")
    if missing:
        raise ValueError("Missing or invalid website files:\n" + "\n".join(sorted(set(missing))))


def pack(site_root, output):
    paths = [site_root / name for name in SITE_FILES]
    paths += [path for path in (site_root / "assets").rglob("*") if path.is_file()]
    files = sorted(path for path in paths if is_public_file(path.relative_to(site_root).as_posix()))
    with TemporaryDirectory(prefix="motiquies-pack-") as temp:
        staged = Path(temp)
        for path in files:
            name = path.relative_to(site_root)
            if not path.is_file() or path.resolve() != site_root / name:
                raise ValueError(f"Expected a regular source file: {name}")
            target = staged / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(path, target)
        validate_site(staged)
        if sum(path.stat().st_size for path in files) > MAX_RELEASE_SIZE:
            raise ValueError("Website exceeds the 128 MiB deployment limit")
        with tarfile.open(output, "w:gz") as archive:
            for path in files:
                name = path.relative_to(site_root)
                archive.add(staged / name, arcname=name.as_posix(), recursive=False)
    print(f"Packed {len(files)} website files")


def unpack(stream, staging):
    total = 0
    with tarfile.open(fileobj=stream, mode="r|gz") as archive:
        for entry in archive:
            total += entry.size
            if total > MAX_RELEASE_SIZE or not entry.isfile() or not is_public_file(entry.name):
                raise ValueError(f"Invalid release entry: {entry.name}")
            target = staging / entry.name
            target.parent.mkdir(parents=True, exist_ok=True)
            with archive.extractfile(entry) as source, target.open("xb") as output:
                shutil.copyfileobj(source, output)


def read_pointer(root, name):
    pointer = root / name
    if not pointer.is_symlink():
        if pointer.exists():
            raise ValueError(f"{pointer} must be a symlink")
        return None
    target = PurePosixPath(os.readlink(pointer))
    if (
        len(target.parts) != 2 or target.parts[0] != "releases"
        or not REVISION.fullmatch(target.name) or not (root / target).is_dir()
    ):
        raise ValueError(f"{pointer} does not point to an installed release")
    return target


def replace_pointer(root, name, target):
    with TemporaryDirectory(prefix=".switch-", dir=root) as temp:
        pointer = Path(temp) / name
        pointer.symlink_to(target, target_is_directory=True)
        pointer.replace(root / name)


def switch_release(root, target):
    current = read_pointer(root, "current")
    if current != target:
        if current is not None:
            replace_pointer(root, "previous", current)
        replace_pointer(root, "current", target)
    print(f"Active website release: {target.name}")


def prune_releases(root):
    retained = {read_pointer(root, name) for name in ("current", "previous")}
    for release in (root / "releases").iterdir():
        relative = PurePosixPath("releases") / release.name
        if REVISION.fullmatch(release.name) and not release.is_symlink() and release.is_dir() and relative not in retained:
            try:
                shutil.rmtree(release)
            except OSError as error:
                print(f"Could not remove old release {release.name}: {error}", file=sys.stderr)


def publish(root, downloads, revision, stream):
    releases = root / "releases"
    releases.mkdir(exist_ok=True)
    target = PurePosixPath("releases") / revision
    release = root / target
    with TemporaryDirectory(prefix=".incoming-", dir=releases) as temp:
        staged = Path(temp) / "site"
        staged.mkdir(mode=0o755)
        unpack(stream, staged)
        validate_site(staged, downloads)
        (staged / "deploy-version.txt").write_text(revision + "\n", encoding="ascii")
        if release.exists():
            validate_site(release, downloads)
        else:
            staged.rename(release)
    switch_release(root, target)
    prune_releases(root)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    rules = parser.add_subparsers(dest="action", required=True)
    package = rules.add_parser("pack", help="Build a validated website archive")
    package.add_argument("archive", type=Path)
    for action in ("receive", "rollback"):
        remote = rules.add_parser(action)
        remote.add_argument("--root", type=Path, required=True)
        remote.add_argument("--downloads", type=Path, required=True)
    args = parser.parse_args()
    if args.action == "pack":
        pack(Path(__file__).resolve().parent.parent, args.archive)
        return

    import fcntl  # Installation and pointer switching run on Linux.

    root = args.root.resolve(strict=True)
    downloads = args.downloads.resolve(strict=True)
    os.umask(0o022)
    with (root / ".deploy.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if args.action == "receive":
            command = os.environ.get("SSH_ORIGINAL_COMMAND", "")
            match = re.fullmatch(r"deploy ([0-9a-f]{40})", command)
            if not match:
                raise ValueError("Expected 'deploy <Git commit>' over SSH")
            publish(root, downloads, match[1], sys.stdin.buffer)
        else:
            previous = read_pointer(root, "previous")
            if previous is None:
                raise ValueError("There is no previous release to restore")
            validate_site(root / previous, downloads)
            switch_release(root, previous)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, tarfile.TarError) as error:
        sys.exit(str(error))
