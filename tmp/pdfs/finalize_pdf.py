import hashlib
import json
import mimetypes
import sys
from collections import Counter
from pathlib import Path
from urllib.parse import unquote, urlsplit

from pypdf import PdfReader, PdfWriter
from pypdf.generic import (
    ArrayObject,
    BooleanObject,
    DecodedStreamObject,
    DictionaryObject,
    FloatObject,
    NameObject,
    NumberObject,
    TextStringObject,
)

sys.stdout.reconfigure(encoding="utf-8")
root = Path(__file__).resolve().parents[2]
work = root / "tmp/pdfs"
manifest = json.loads((work / "manifest.json").read_text(encoding="utf-8"))
reader = PdfReader(work / "portfolio-base.pdf")
assert len(reader.pages) == len(manifest["pages"])
writer = PdfWriter()
writer.clone_document_from_reader(reader)
writer.pdf_header = "%PDF-1.7"
writer.add_metadata({
    "/Title": "俞文涛作品集（完整版）",
    "/Author": "俞文涛",
    "/Subject": "个人作品集、AI 短剧制作、应用使用详情与原始媒体附件",
    "/Keywords": "AI短剧,AI Agent,作品集,俞文涛",
})

embedded = {}
for item in manifest["attachmentFiles"]:
    source = root / item["file"]
    attachment = writer.add_attachment(item["name"], source.read_bytes())
    attachment.alternative_name = TextStringObject(item["name"])
    attachment.description = TextStringObject("作品集原始文件 / " + item["name"])
    attachment.associated_file_relationship = NameObject("/Source")
    attachment.subtype = NameObject("/" + (mimetypes.guess_type(source.name)[0] or "application/octet-stream"))
    attachment.size = NumberObject(source.stat().st_size)
    embedded[item["key"]] = attachment

writer.root_object[NameObject("/AF")] = ArrayObject(
    [item.pdf_object.indirect_reference for item in embedded.values()]
)

destinations = {item["id"]: index for index, item in enumerate(manifest["pages"])}
destinations.update(dict.fromkeys(("script", "storyboard", "generation", "editing"), destinations["pdf-drama"]))
attachment_links = Counter()
internal_links = 0
unresolved = []
for page in writer.pages:
    for reference in page.get("/Annots", []):
        annotation = reference.get_object()
        action = annotation.get("/A")
        if not action:
            continue
        uri = str(action.get("/URI", ""))
        if uri.startswith("https://pdf-export.local/attachment/"):
            key = unquote(uri.rsplit("/", 1)[-1])
            item = embedded[key]
            rectangle = annotation["/Rect"]
            width = max(1, float(rectangle[2]) - float(rectangle[0]))
            height = max(1, float(rectangle[3]) - float(rectangle[1]))
            appearance = DecodedStreamObject()
            appearance.set_data(b"q Q")
            appearance.update({
                NameObject("/Type"): NameObject("/XObject"),
                NameObject("/Subtype"): NameObject("/Form"),
                NameObject("/BBox"): ArrayObject([NumberObject(0), NumberObject(0), FloatObject(width), FloatObject(height)]),
                NameObject("/Resources"): DictionaryObject(),
            })
            annotation[NameObject("/Subtype")] = NameObject("/FileAttachment")
            annotation[NameObject("/FS")] = item.pdf_object.indirect_reference
            annotation[NameObject("/Contents")] = TextStringObject("打开原始附件 / " + item.name)
            annotation[NameObject("/T")] = TextStringObject(item.name)
            annotation[NameObject("/Name")] = NameObject("/Paperclip")
            annotation[NameObject("/F")] = NumberObject(4)
            annotation[NameObject("/AP")] = DictionaryObject({NameObject("/N"): writer._add_object(appearance)})
            del annotation["/A"]
            attachment_links[key] += 1
        elif uri.startswith("file:"):
            fragment = unquote(urlsplit(uri).fragment)
            if fragment in destinations:
                annotation[NameObject("/Dest")] = ArrayObject([
                    writer.pages[destinations[fragment]].indirect_reference,
                    NameObject("/Fit"),
                ])
                del annotation["/A"]
                internal_links += 1
            else:
                unresolved.append(uri)

assert set(attachment_links) == set(embedded), attachment_links
assert not unresolved, unresolved
for index, item in enumerate(manifest["pages"]):
    writer.add_outline_item(item["title"], index)
writer.root_object[NameObject("/PageMode")] = NameObject("/UseOutlines")
writer.root_object[NameObject("/ViewerPreferences")] = DictionaryObject({
    NameObject("/DisplayDocTitle"): BooleanObject(True),
})

output = root / "PDF作品集/pdf/俞文涛_作品集_完整版.pdf"
draft = work / "portfolio-verified.tmp"
with draft.open("wb") as stream:
    writer.write(stream)

final = PdfReader(draft)
assert len(final.pages) == len(manifest["pages"])
assert len(final.attachments) == len(manifest["attachmentFiles"])
for item in manifest["attachmentFiles"]:
    content = final.attachments[item["name"]][0]
    assert hashlib.sha256(content).digest() == hashlib.sha256((root / item["file"]).read_bytes()).digest()
text = "\n\n".join(f"PAGE {index + 1}\n" + page.extract_text() for index, page in enumerate(final.pages))
(work / "final-text.txt").write_text(text, encoding="utf-8")
final.close()
draft.replace(output)
print(json.dumps({
    "output": str(output),
    "pages": len(manifest["pages"]),
    "bytes": output.stat().st_size,
    "attachments": len(embedded),
    "attachment_links": sum(attachment_links.values()),
    "internal_links": internal_links,
    "attachment_hashes_verified": True,
}, ensure_ascii=False))
