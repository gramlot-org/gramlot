from datetime import date
from pathlib import Path
from genro_bag import Bag
from xml.etree import ElementTree as ET
folder=Path(__file__).parent/'docstore'
for name,description,day in [
 ('TK-001','Update the welcome page','2026-01-08'),
 ('TK-002','Check the invoice total','2026-02-14'),
 ('TK-003','Review the calendar','2026-03-26'),
 ('TK-004','Confirm the delivery date','2026-04-30')]:
 root=ET.Element('GenRoBag')
 ET.SubElement(root,'name').text=name
 ET.SubElement(root,'description').text=description
 ET.SubElement(root,'date',_T='D').text=day
 ET.indent(root)
 file=folder/(name+'.xml')
 ET.ElementTree(root).write(file,encoding='utf-8',xml_declaration=True)
 b=Bag.from_xml(file.read_bytes(),raise_on_error=True)
 assert b['date']==date.fromisoformat(day)
