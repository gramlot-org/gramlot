from pathlib import Path
from gramlot_py_server.uvicorn import create_application

application = create_application(Path(__file__).resolve().parent / 'pages')
