"""Page-owned chat files. Only committed references are visible to the conversation."""
import codecs
from pathlib import Path
from tempfile import TemporaryDirectory
from uuid import uuid4

from ..server.upload import UploadTarget
from .base import upload


TEXT_EXTENSIONS = ('txt', 'md', 'csv', 'json', 'py', 'js', 'ts', 'jsx', 'tsx', 'html', 'css',
                   'sql', 'yaml', 'yml', 'xml', 'sh', 'toml', 'log')
FILE_TYPES = dict(png='image/png', jpg='image/jpeg', jpeg='image/jpeg', webp='image/webp',
                  pdf='application/pdf', **dict.fromkeys(TEXT_EXTENSIONS, 'text/plain'))


class ChatAttachments:
    def __init__(self):
        self.directory = TemporaryDirectory()
        self.files = {}
        self.url = ''

    @upload
    def receive(self, metadata):
        name, media, size = (metadata[k] for k in ('name', 'mediaType', 'size'))
        if (not name or '/' in name or '\\' in name or len(name) > 255 or '.' not in name
                or FILE_TYPES.get(name.rsplit('.', 1)[1].lower()) != media or not size):
            raise ValueError('Invalid chat attachment')
        return _ChatFile(self, name, media, size)

    def open_image(self, ref):
        record, path = self.files[ref]
        if not record['mediaType'].startswith('image/'):
            raise ValueError('Expected image')
        return path.open('rb'), record['mediaType']

    def close(self):
        self.files.clear()
        self.directory.cleanup()


class _ChatFile(UploadTarget):
    def __init__(self, store, name, media, size):
        super().__init__(max_bytes=size)
        self.store = store
        ref = uuid4().hex
        self.record = dict(ref=ref, name=name, mediaType=media, size=size)
        if media.startswith('image/'):
            self.record['url'] = store.url + ref
        self.path = Path(store.directory.name) / ref
        self.file = self.path.open('xb')
        self.decoder = codecs.getincrementaldecoder('utf-8')() if media == 'text/plain' else None
        self.header = b''
        self.outcome = {'state':'pending'}

    def write(self, chunk):
        if self.decoder:
            self.decoder.decode(chunk)
            if b'\x00' in chunk:
                raise ValueError('Invalid text attachment')
        self.header += chunk[:12-len(self.header)]
        self.file.write(chunk)

    def finish(self):
        media = self.record['mediaType']
        if self.decoder:
            self.decoder.decode(b'', final=True)
        else:
            signature = {'image/png':b'\x89PNG\r\n\x1a\n', 'image/jpeg':b'\xff\xd8\xff',
                         'image/webp':b'RIFF', 'application/pdf':b'%PDF-'}[media]
            if not self.header.startswith(signature) or (media == 'image/webp' and self.header[8:12] != b'WEBP'):
                raise ValueError('Invalid attachment content')
        self.file.close()
        self.store.files[self.record['ref']] = self.record, self.path
        self.outcome = {'state':'completed', 'result':self.record}
        return self.outcome

    def abort(self):
        if self.outcome['state'] != 'completed':
            self.file.close()
            self.path.unlink(missing_ok=True)
            self.outcome = {'state':'unsaved'}
        return self.outcome

    def status(self):
        return self.outcome
