"""Portable database pages (GC-000 §§11.157, 11.165). Applications authorize access to model tables."""

import re

from genro_bag import Bag

from gramlot.page import Page, endpoint

_MISSING = object()
_NAME = r"[A-Za-z_][A-Za-z0-9_]*"
_AUX = rf"(?:@{_NAME}\.)*{_NAME}"


def _names(value, pattern=_NAME):
    if value is None:
        return []
    if not isinstance(value, str):
        raise TypeError("Expected comma-separated names")
    names = [name.strip() for name in value.split(",")]
    if not all(re.fullmatch(pattern, name) for name in names):
        raise ValueError("Invalid selector field")
    return names


def _conditions(expression, params, used):
    if not isinstance(expression, str):
        raise TypeError("Expected a selector condition")
    clauses = []
    for item in re.split(r"\s+AND\s+", expression.strip(), flags=re.IGNORECASE):
        match = re.fullmatch(rf"\$({_NAME})\s*=\s*:({_NAME})", item)
        if not match or match[2] not in params:
            raise ValueError("Expected a $column=:parameter condition with a bound value")
        used.add(match[2])
        clauses.append([match[1], "exact", params[match[2]]])
    return clauses


class DbPage(Page):
    """Select from the model of the current application, using only the base database contract."""

    requires = {"db": ["base.pkey", "base.caption_field", "base.query"]}

    # These helpers are deliberately not endpoints. The application's marked methods
    # authorize the operation and identities and fix the projection before calling them.
    def _getRecord(self, *, table, pkey, columns):
        """Read a single row using the page's explicit projection of editable fields."""
        db = self.db
        rows = db.query(table, columns, [[db.pkey(table), "exact", pkey]], [], 1).fetch()
        if not rows:
            raise LookupError("Record not found")
        return Bag(rows[0])

    def _saveRecord(self, *, table, pkey, data):
        if not isinstance(data, Bag):
            raise TypeError("Expected a record Bag")
        fields = {}
        for node in data.nodes:
            if node.label in fields or isinstance(node.value, (Bag, list, dict, tuple)):
                raise ValueError("Expected a flat record with unique fields")
            fields[node.label] = node.value
        return dict(pkey=self.db.save_record(table, pkey, fields))

    def _deleteRecord(self, *, table, pkey):
        return dict(deleted=self.db.delete_record(table, pkey))

    def _deleteSelection(self, *, table, pkeys):
        return dict(deleted=self.db.delete_selection(table, pkeys))

    @endpoint
    def dbSelect(self, *, table, select_qs=_MISSING, select_id=_MISSING,
                 columns=None, hiddenColumns=None, auxColumns=None, order_by=None,
                 limit=10, caption_field=None, ignoreCase=True, condition=None,
                 weakCondition=False, **params):
        """Resolve an identity, or search a caption by prefix and then by containment."""
        if (select_qs is _MISSING) == (select_id is _MISSING):
            raise ValueError("Supply exactly one of select_qs or select_id")
        if not isinstance(table, str) or not re.fullmatch(rf"{_NAME}(?:\.{_NAME})*", table):
            raise ValueError("Expected a model table")
        if limit is not None and (type(limit) is not int or limit < 1):
            raise ValueError("Expected a positive limit or None")
        if type(ignoreCase) is not bool or not isinstance(weakCondition, (bool, str)):
            raise TypeError("Invalid selector options")
        if select_id is _MISSING:
            if not isinstance(select_qs, str):
                raise TypeError("Expected text for select_qs")
        elif not ((isinstance(select_id, str) and select_id) or
                  (type(select_id) is int and abs(select_id) <= 9007199254740991)):
            raise TypeError("Expected a nonempty string or safe integer for select_id")
        if any(name.startswith(("select_", "_")) or name == "where" for name in params):
            raise ValueError("Invalid selector parameter")
        used = set()
        hard = _conditions(condition, params, used) if condition is not None else []
        soft = []
        if weakCondition is True:
            hard, soft = [], hard
        elif isinstance(weakCondition, str):
            soft = _conditions(weakCondition, params, used)
        if used != params.keys():
            raise ValueError("Unexpected selector parameters")

        db = self.db
        identifier = db.pkey(table)
        caption = db.caption_field(table) if caption_field is None else caption_field
        if not isinstance(caption, str) or not re.fullmatch(_NAME, caption):
            raise ValueError("Expected a caption field")
        visible = list(dict.fromkeys([caption, *_names(columns), *_names(auxColumns, _AUX)]))
        projection = list(dict.fromkeys([identifier, *visible, *_names(hiddenColumns)]))
        ordering = _names(order_by, rf"-?{_NAME}") if order_by is not None else list(dict.fromkeys([caption, identifier]))
        result = {"identifier": identifier, "caption": caption}

        def fetch(filters, count):
            query = db.query(table, projection, filters, ordering, count)
            if auxColumns is not None:
                # Hidden fields follow the visible projection and may already be resolved.
                descriptors = query.columns
                positions = {field: i for i, field in enumerate(projection)}
                display = [descriptors[positions[field]] for field in visible]
                result["columns"] = [column["name"] for column in display]
                result["headers"] = [
                    column["name_short"] if column["name_short"] is not None else
                    column["name_long"] if column["name_long"] is not None else
                    (column["source"] or field).rsplit(".", 1)[-1]
                    for field, column in zip(visible, display)
                ]
            return query.fetch()

        if select_id is not _MISSING:
            identity = [[identifier, "exact", select_id]]
            rows = fetch(identity + hard, 1)
            if not rows and hard:
                rows = fetch(identity, 1)
                if rows:
                    result["errors"] = "Current value does not fit condition."
        else:
            def search(filters):
                if not select_qs:
                    return fetch(filters, limit)
                for operator in ("startswith", "contains"):
                    op = "i" + operator if ignoreCase else operator
                    rows = fetch([*filters, [caption, op, select_qs]], limit)
                    if rows:
                        return rows
                return []

            rows = search(hard + soft)
            if not rows and soft:
                rows = search(hard)
        result["rows"] = rows
        return result
