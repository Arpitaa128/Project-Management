from contextlib import contextmanager
from typing import Any, Dict, List, Optional, Tuple
import pyodbc

from .config import (
    MSSQL_DATABASE,
    MSSQL_DRIVER,
    MSSQL_ENCRYPT,
    MSSQL_PASSWORD,
    MSSQL_SERVER,
    MSSQL_TRUSTED_CONNECTION,
    MSSQL_TRUST_SERVER_CERTIFICATE,
    MSSQL_USERNAME,
)


def build_connection_string() -> str:
    parts = [
        f"DRIVER={{{MSSQL_DRIVER}}}",
        f"SERVER={MSSQL_SERVER}",
        f"DATABASE={MSSQL_DATABASE}",
        f"Encrypt={MSSQL_ENCRYPT}",
        f"TrustServerCertificate={MSSQL_TRUST_SERVER_CERTIFICATE}",
    ]
    if MSSQL_TRUSTED_CONNECTION:
        parts.append("Trusted_Connection=yes")
    else:
        parts.append(f"UID={MSSQL_USERNAME}")
        parts.append(f"PWD={MSSQL_PASSWORD}")
    return ";".join(parts) + ";"


def get_connection() -> pyodbc.Connection:
    return pyodbc.connect(build_connection_string(), autocommit=False)


@contextmanager
def db_cursor(commit: bool = False):
    conn = get_connection()
    cursor = conn.cursor()
    try:
        yield cursor
        if commit:
            conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


def rows_to_dicts(cursor: pyodbc.Cursor, rows: List[pyodbc.Row]) -> List[Dict[str, Any]]:
    columns = [col[0] for col in cursor.description] if cursor.description else []
    result: List[Dict[str, Any]] = []
    for row in rows:
        item: Dict[str, Any] = {}
        for idx, col in enumerate(columns):
            val = row[idx]
            if isinstance(val, str):
                val = val.rstrip() if col in ("UserID", "EmployeeCode", "ManagerID") else val
            item[col] = val
        result.append(item)
    return result


def fetch_all(query: str, params: Tuple[Any, ...] = ()) -> List[Dict[str, Any]]:
    with db_cursor(commit=False) as cursor:
        cursor.execute(query, params)
        rows = cursor.fetchall()
        return rows_to_dicts(cursor, rows)


def fetch_one(query: str, params: Tuple[Any, ...] = ()) -> Optional[Dict[str, Any]]:
    with db_cursor(commit=False) as cursor:
        cursor.execute(query, params)
        row = cursor.fetchone()
        if not row:
            return None
        return rows_to_dicts(cursor, [row])[0]


def is_identity_column(cursor: pyodbc.Cursor, full_table_name: str, column_name: str) -> bool:
    cursor.execute(
        "SELECT CAST(COLUMNPROPERTY(OBJECT_ID(?), ?, 'IsIdentity') AS INT)",
        (full_table_name, column_name),
    )
    row = cursor.fetchone()
    return bool(row and row[0] == 1)


def next_pk_value(cursor: pyodbc.Cursor, full_table_name: str, pk_column: str) -> int:
    # full_table_name is strictly internal constant from router code, never user input
    cursor.execute(f"SELECT ISNULL(MAX([{pk_column}]), 0) + 1 FROM {full_table_name} WITH (UPDLOCK, HOLDLOCK)")
    row = cursor.fetchone()
    return int(row[0]) if row and row[0] is not None else 1


def execute_write(query: str, params: Tuple[Any, ...] = ()) -> int:
    with db_cursor(commit=True) as cursor:
        cursor.execute(query, params)
        return cursor.rowcount
