"""Resolve public package names through Python's module cache on first access."""

from importlib import import_module


def deferred_exports(namespace, modules):
    def __getattr__(name):
        module = modules.get(name)
        if module is None:
            raise AttributeError(f"module {namespace['__name__']!r} has no attribute {name!r}")
        value = getattr(import_module(module, namespace["__name__"]), name)
        namespace[name] = value
        return value

    def __dir__():
        return sorted(set(namespace) | set(namespace["__all__"]))

    return __getattr__, __dir__
