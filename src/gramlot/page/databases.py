"""Public service capabilities and the page's view of its hosting application (GC-000 §11.157)."""

_DB = (
    ("pkey", "caption_field", "query", "save_record", "delete_record", "delete_selection"),
    ("table", "migration_plan", "migrate"),
)
_STORAGE = (
    ("add_mount", "has_mount", "node", "exists", "read_text", "read_bytes", "write_text", "write_bytes",
     "open", "async_open"),
    ("fullpath", "path", "resolved_path", "is_file", "is_dir", "size", "mtime", "basename", "stem",
     "suffix", "parent", "dirname", "ext", "splitext", "ext_attributes", "md5hash", "mimetype",
     "read", "write", "delete", "copy_to", "move_to", "append", "extend", "zip", "children",
     "child", "mkdir", "local_path", "call", "serve", "get_metadata", "set_metadata", "url",
     "internal_url", "versions", "version_count", "compact_versions", "fill_from_url", "to_base64"),
)


def _group(keys, enabled):
    enabled = set(keys if enabled is True else enabled)
    unknown = enabled.difference(keys)
    if unknown:
        raise ValueError(f"Unknown capabilities: {sorted(unknown)}")
    return {key: key in enabled for key in keys}


def db_capabilities(*, base=(), extended=()):
    """Return all database capabilities. Each group selects names, or True for the whole group."""
    return {"base": _group(_DB[0], base), "extended": _group(_DB[1], extended)}


def storage_capabilities(*, base=(), extended=()):
    """Return all storage capabilities, using the same keys in declarations on both hosts."""
    return {"base": _group(_STORAGE[0], base), "extended": _group(_STORAGE[1], extended)}


class UnsupportedDb:
    """The database of a host without database access."""

    def __init__(self):
        self.capabilities = db_capabilities()

    def _unsupported(self, *args, **kwargs):
        raise RuntimeError("Database access unsupported by this host")

    save_record = delete_record = delete_selection = _unsupported
    pkey = caption_field = query = table = migration_plan = migrate = _unsupported


class UnsupportedStorage:
    """The storage of a host without a filesystem."""

    def __init__(self):
        self.capabilities = storage_capabilities()

    def _unsupported(self, *args, **kwargs):
        raise RuntimeError("Storage unsupported by this host")

    add_mount = has_mount = node = _unsupported


class _PageServices:
    @property
    def db(self):
        return UnsupportedDb() if self.application is None else self.application.db

    @property
    def async_db(self):
        return UnsupportedDb() if self.application is None else self.application.async_db

    def get_db(self, name):
        if self.application is None:
            raise RuntimeError("Database access unsupported by this host")
        return self.application.get_db(name)

    def get_async_db(self, name):
        if self.application is None:
            raise RuntimeError("Database access unsupported by this host")
        return self.application.get_async_db(name)

    @property
    def storage(self):
        return UnsupportedStorage() if self.application is None else self.application.storage


def supports_page(server, cls):
    """Check every declaration in the inheritance chain, before a page ID is allocated."""
    for parent in cls.__mro__:
        for service, paths in vars(parent).get("requires", {}).items():
            if not isinstance(paths, list):
                raise TypeError("Page requirements must be lists")
            if service == "server":
                if not set(paths).issubset(server.capabilities):
                    return False
                continue
            if service not in ("db", "storage"):
                raise ValueError(f"Unknown service {service}")
            application = server.application
            if not paths:
                continue
            if application is None:
                return False
            available = application.db_capabilities if service == "db" else application.storage.capabilities
            for path in paths:
                group, key = path.split(".")
                if available.get(group, {}).get(key) is not True:
                    return False
    return True
