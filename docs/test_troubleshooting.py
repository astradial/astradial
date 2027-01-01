"""Check the troubleshooting links using markdown-it-py."""

import unittest
from pathlib import Path
from xml.etree import ElementTree

from markdown_it import MarkdownIt


ROOT = Path(__file__).resolve().parents[1]


def render(path):
    html = MarkdownIt("commonmark", {"html": False, "xhtmlOut": True}).render(
        path.read_text(encoding="utf-8")
    )
    return ElementTree.fromstring(f"<article>{html}</article>")


class TroubleshootingLinksTest(unittest.TestCase):
    def test_readme_and_guide_links(self):
        readme = ROOT / "README.md"
        article = render(readme)
        section = article.find("./h2[.='Troubleshooting']")
        self.assertIsNotNone(section)
        paragraph = list(article)[list(article).index(section) + 1]
        link = paragraph.find("a[@href='docs/troubleshooting.md']")
        self.assertIsNotNone(link)
        self.assertEqual(link.text, "Troubleshoot SIP registration and audio")

        guide = readme.parent / link.get("href")
        backlink = render(guide).find(".//a[@href='../README.md#quick-start']")
        self.assertIsNotNone(backlink)
        path, anchor = backlink.get("href").split("#")
        self.assertEqual((guide.parent / path).resolve(), readme)
        headings = [h.text.lower().replace(" ", "-") for h in article.findall("h2")]
        self.assertIn(anchor, headings)


if __name__ == "__main__":
    unittest.main()
