"""A page with two startup calls in sequence: the result of the first triggers the second (issue #126)."""
import asyncio

from gramlot import Page as BasePage
from gramlot import endpoint


class Page(BasePage):
    title = "Startup hold"

    def main(self, root):
        box = root.div(datapath="startup")
        box.div("^.status", id="status")
        box.div("^.detail", id="detail")
        box.dataRpc("load_status", result_path=".status", _onStart=True)
        box.dataRpc("load_detail", result_path=".detail", status="^.status")

    @endpoint
    async def load_status(self, **kwargs):
        await asyncio.sleep(0.5)
        return "ready"

    @endpoint
    async def load_detail(self, status, **kwargs):
        await asyncio.sleep(0.2)
        return f"detail of {status}"
