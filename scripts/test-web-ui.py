#!/usr/bin/env python3
"""Exercise the actual C renderer with host substitutes; optionally export HTML."""
import argparse
import os
from pathlib import Path
import re
import subprocess
import tempfile
from html.parser import HTMLParser

REPO = Path(__file__).resolve().parent.parent


def function(source, name):
    match = re.search(r"^static [^\n]+\b" + name + r"\(", source, re.M)
    if not match:
        raise ValueError(name)
    start = source.index("{", match.start())
    # Ignore braces inside C strings, chars, and comments.
    tokens = re.compile(r'"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|/\*[\s\S]*?\*/|//[^\n]*|[{}]')
    depth = 0
    for token in tokens.finditer(source, start):
        if token.group() == "{":
            depth += 1
        elif token.group() == "}":
            depth -= 1
            if depth == 0:
                return source[match.start():token.end()]
    raise ValueError("Unclosed function " + name)


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.names = set()
        self.forms = []
        self.current = None
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            assert attrs["id"] not in self.ids, "Duplicate id: " + attrs["id"]
            self.ids.add(attrs["id"])
        if "name" in attrs:
            self.names.add(attrs["name"])
        if tag == "form":
            assert self.current is None, "Nested form"
            self.current = []
        if self.current is not None:
            self.current.append((tag, attrs))

    def handle_endtag(self, tag):
        if tag == "form":
            assert self.current is not None, "Unmatched form close"
            self.forms.append(self.current)
            self.current = None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--export", type=Path, help="Export production-rendered fixture HTML")
    args = parser.parse_args()
    source = (REPO / "firmware/src/webserver.c").read_text()
    version = re.search(r'GROWHUB_VERSION=.*?([0-9]+\.[0-9]+\.[0-9]+C)', (REPO / "firmware/platformio.ini").read_text())[1]
    header = source[source.index("static const char PAGE_HEADER"):source.index("static bool appendf")]
    macros = "\n".join(re.findall(r"^#define UI_.*$", source, re.M))
    helpers = ["appendf", "flush_page_chunk", "html_escape", "write_outlet_select", "outlet_display_name", "find_condition", "ui_temp_from_c", "ui_temp_to_c", "render_dashboard", "root_handler"]
    unit = f'#define GROWHUB_VERSION "{version}"\n' + header + macros + "\n" + "\n".join(function(source, name) for name in helpers)
    with tempfile.TemporaryDirectory(prefix="growhub-web-") as tmp:
        tmp = Path(tmp)
        (tmp / "web_ui_under_test.h").write_text(unit)
        subprocess.run([os.environ.get("CC", "cc"), "-std=c11", "-Wall", "-Wextra", "-Werror", "-Wno-unused-function", "-fsanitize=address,undefined", "-g", "-I" + str(REPO / "firmware/src"), "-I" + str(tmp), str(REPO / "tests/web_ui_fixture.c"), "-o", str(tmp / "render")], check=True)
        for case in ["normal", "invalid", "maximum", "manual-pump"]:
            result = subprocess.run([str(tmp / "render"), case], capture_output=True, text=True, check=True, env={**os.environ, "ASAN_OPTIONS": "detect_leaks=0"})
            html = result.stdout
            page = Page()
            page.feed(html)
            assert page.current is None and html.endswith("</body></html>")
            assert {"controls", "schedules", "settings", "device-info", "rename-dialog"} <= page.ids
            required = {"dev_name", "timezone", "time_src", "temp_unit", "sntp_primary", "sntp_secondary", "ssid", "password", "keep_ap", "mqtt_host", "mqtt_port", "sched_v3", "sched_clear", "ota_url", "reboot", "reset"}
            required |= {f"outlet_{i}" for i in range(1, 5)} | {f"label_{i}" for i in range(1, 5)}
            assert required <= page.names, required - page.names
            commands = [f for f in page.forms if any(a.get("class") == "outlet-command" for _, a in f)]
            assert len(commands) == 4
            for i, form in enumerate(commands, 1):
                assert [a["value"] for _, a in form if a.get("name") == "control_outlet"] == [str(i)]
                assert not any(a.get("name") == "mode" for _, a in form)
            if case == "invalid":
                assert "class='unavailable'>Unavailable" in html
            if case == "manual-pump":
                assert "Switch this outlet to Auto to use Run Now." in html
                assert "href='/save?pump_run_now=" not in html
            if case == "maximum":
                assert "value='" + "&#39;" * 32 + "'" in html
            if case == "normal" and args.export:
                args.export.parent.mkdir(parents=True, exist_ok=True)
                args.export.write_text(html)
            print(f"{case}: renderer complete; {len(html.encode())} bytes; all settings and isolated outlet forms preserved")


if __name__ == "__main__":
    main()
