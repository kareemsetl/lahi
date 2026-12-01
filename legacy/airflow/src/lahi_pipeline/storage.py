"""Storage abstraction layer - same interface for local filesystem and S3."""

import os
from abc import ABC, abstractmethod
from pathlib import Path


class StorageBackend(ABC):
    """Abstract base class for storage backends."""

    @abstractmethod
    def read(self, path: str) -> bytes:
        """Read file contents."""
        pass

    @abstractmethod
    def write(self, path: str, data: bytes) -> None:
        """Write data to file."""
        pass

    @abstractmethod
    def list_files(self, prefix: str = "") -> list[str]:
        """List files with optional prefix filter."""
        pass

    @abstractmethod
    def delete(self, path: str) -> None:
        """Delete a file."""
        pass

    @abstractmethod
    def exists(self, path: str) -> bool:
        """Check if file exists."""
        pass


class LocalStorage(StorageBackend):
    """Local filesystem storage backend."""

    def __init__(self, base_path: str):
        self.base_path = Path(base_path)
        self.base_path.mkdir(parents=True, exist_ok=True)

    def read(self, path: str) -> bytes:
        return (self.base_path / path).read_bytes()

    def write(self, path: str, data: bytes) -> None:
        full_path = self.base_path / path
        full_path.parent.mkdir(parents=True, exist_ok=True)
        full_path.write_bytes(data)

    def list_files(self, prefix: str = "") -> list[str]:
        search_path = self.base_path / prefix
        if not search_path.exists():
            return []
        return [str(p.relative_to(self.base_path)) for p in search_path.rglob("*") if p.is_file()]

    def delete(self, path: str) -> None:
        (self.base_path / path).unlink(missing_ok=True)

    def exists(self, path: str) -> bool:
        return (self.base_path / path).exists()


class S3Storage(StorageBackend):
    """S3 storage backend using Airflow's S3Hook."""

    def __init__(self, bucket: str, prefix: str = ""):
        from airflow.providers.amazon.aws.hooks.s3 import S3Hook

        self.bucket = bucket
        self.prefix = prefix.strip("/")
        self.hook = S3Hook(aws_conn_id="aws_default")

    def _full_key(self, path: str) -> str:
        return f"{self.prefix}/{path}" if self.prefix else path

    def read(self, path: str) -> bytes:
        return self.hook.read_key(self._full_key(path), self.bucket)

    def write(self, path: str, data: bytes) -> None:
        self.hook.load_bytes(data, self._full_key(path), self.bucket, replace=True)

    def list_files(self, prefix: str = "") -> list[str]:
        full_prefix = self._full_key(prefix)
        keys = self.hook.list_keys(self.bucket, prefix=full_prefix) or []
        base_len = len(self.prefix) + 1 if self.prefix else 0
        return [k[base_len:] for k in keys]

    def delete(self, path: str) -> None:
        self.hook.delete_objects(self.bucket, [self._full_key(path)])

    def exists(self, path: str) -> bool:
        return self.hook.check_for_key(self._full_key(path), self.bucket)


def get_storage() -> StorageBackend:
    """Factory function - returns appropriate backend based on environment."""
    storage_type = os.environ.get("STORAGE_TYPE", "local")

    if storage_type == "local":
        return LocalStorage(os.environ["STORAGE_PATH"])
    elif storage_type == "s3":
        return S3Storage(
            bucket=os.environ["S3_BUCKET"],
            prefix=os.environ.get("S3_PREFIX", ""),
        )
    else:
        raise ValueError(f"Unknown STORAGE_TYPE: {storage_type}")
