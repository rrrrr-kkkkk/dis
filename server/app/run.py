import argparse
import os

import uvicorn

from app.config.app_config import get_config


def main():
    parser = argparse.ArgumentParser(description="Run the Lumi local API")
    parser.add_argument("--port", type=int, metavar="PORT")
    args = parser.parse_args()
    if args.port is not None:
        if not 1 <= args.port <= 65535:
            parser.error("--port must be between 1 and 65535")
        os.environ["API_PORT"] = str(args.port)
        os.environ["LUMI_CLI_FIELDS"] = "api_port"
    config = get_config()
    uvicorn.run("app.main:create_app", factory=True, host=config.api_host, port=config.api_port, access_log=False)


if __name__ == "__main__":
    main()
