"""Immutable collection declarations. Mutable Bag nodes belong to each server."""

from dataclasses import dataclass


class _Attributes(dict):
    """Read-only dicts retain the JSON and TYTX contract of builder metadata."""

    __slots__ = ()

    def __new__(cls, values):
        result = super().__new__(cls)
        dict.update(result, ((key, _freeze(value)) for key, value in values.items()))
        return result

    def __init__(self, values):
        pass

    def _readonly(self, *args, **kwargs):
        raise TypeError("Collection attributes are read-only")

    __setitem__ = __delitem__ = __ior__ = clear = pop = popitem = setdefault = update = _readonly

    def __deepcopy__(self, memo):
        # A local grammar extension copies the Bag, not its immutable leaves.
        return self


def _freeze(value):
    if isinstance(value, dict):
        return _Attributes(value)
    if isinstance(value, (tuple, list)):
        return tuple(_freeze(item) for item in value)
    if isinstance(value, set):
        return frozenset(value)
    return value


def declarations(schema):
    """Yield abstracts and elements without carrying a builder's runtime cache."""
    def section(bag):
        for node in bag:
            if node.label != "_abstracts":
                yield node.label, {k: v for k, v in node.attr.items() if k != "_cached_info"}

    return section(schema["_abstracts"]), section(schema)


@dataclass(frozen=True)
class CollectionSchema:
    sections: tuple

    @classmethod
    def compile(cls, schema):
        return cls(tuple(tuple((name, _Attributes(attrs)) for name, attrs in section)
                         for section in declarations(schema)))
