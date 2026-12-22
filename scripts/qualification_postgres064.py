"""Use the published Asqueel PageDatabase on an isolated PostgreSQL fixture."""
from types import SimpleNamespace
import pytest
from asqueel import AsqueelDb
from kajenn_db.page import AsqueelPageDatabase
from gramlot.db import DbPage
from genro_bag import Bag


def test_frozen_core(pg_source):
    owner = AsqueelDb(pg_source)
    try:
        with owner.open() as native:
            page = DbPage()
            page.application = SimpleNamespace(db=AsqueelPageDatabase(native))
            table = 'app.note'

            def save(key, text):
                return page._saveRecord(table=table, pkey=key, data=Bag({'text': text}))['pkey']

            def read(key):
                return page._getRecord(table=table, pkey=key, columns=['text'])['text']

            a, b, c = [save('*newrecord*', text) for text in ('One', 'Two', 'Three')]
            assert save(a, 'Updated') == a
            assert read(a) == 'Updated'
            with pytest.raises(LookupError):
                page._deleteSelection(table=table, pkeys=[a, 'missing'])
            assert read(a) == 'Updated'
            assert page._deleteRecord(table=table, pkey=c) == {'deleted': 1}
            assert page._deleteSelection(table=table, pkeys=[a, b]) == {'deleted': 2}
            for key in (a, b, c):
                with pytest.raises(LookupError):
                    read(key)
    finally:
        owner.close()
