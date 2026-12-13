"""The core does not load ``foo_data.tytx`` by itself (amendment 11.113)."""
import asyncio

from genro_bag import Bag
from genro_tytx import from_tytx, to_tytx
from gramlot.server import GramlotFileServer
from rpc_answer import decode_answer


def response(server, page_id, name='main', kind='source'):
    return decode_answer(asyncio.run(server.call(to_tytx(dict(
        id='r', pageId=page_id, contentType=kind, name=name, params={}
    )))))


def test_a_data_file_beside_the_page_is_not_loaded_and_is_not_public(tmp_path):
    (tmp_path / 'foo.py').write_text('''from gramlot import Page as BasePage
class Page(BasePage):
    def main(self, root):
        root.input(value="^customer.name", default="Default")
''')
    data = Bag()
    data.set_item('customer.name', 'Ada')
    (tmp_path / 'foo_data.tytx').write_text(to_tytx(data))
    server = GramlotFileServer(tmp_path)
    page_id = asyncio.run(server.open_page('/foo')).page_id
    reply = response(server, page_id)
    assert 'value' in reply and 'error' not in reply
    assert 'data' not in reply
    assert not hasattr(server, 'resolve_data')
    assert server.companion_file('/foo_data.tytx') is None
    server.close_all()
