"""Expected hosted URLs for styles in the standard collection inventory."""
from gramlot.collection import collection_graph, standard_collections


def collection_styles(prefix=""):
    return [f"{prefix}/gramlot/collections/{item.name}/{item.build_id[7:]}/{path}"
            for item in collection_graph(standard_collections()) for path in item.css]
