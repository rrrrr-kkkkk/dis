"""SQLite FTS5 trigram index; quoted literal queries cannot inject FTS syntax."""


def install_indexes(execute):
    for name, table, columns in (
        ("record_search", "records", ("title", "content", "project", "tag")),
        ("message_search", "data_entities", ("search_text",)),
    ):
        cols = ", ".join(columns)
        new = ", ".join("new." + col for col in columns)
        old = ", ".join("old." + col for col in columns)
        execute(f"CREATE VIRTUAL TABLE IF NOT EXISTS {name} USING fts5({cols}, content='{table}', content_rowid='id', tokenize='trigram')")
        execute(f"CREATE TRIGGER IF NOT EXISTS {name}_insert AFTER INSERT ON {table} BEGIN INSERT INTO {name}(rowid, {cols}) VALUES (new.id, {new}); END")
        execute(f"CREATE TRIGGER IF NOT EXISTS {name}_delete AFTER DELETE ON {table} BEGIN INSERT INTO {name}({name}, rowid, {cols}) VALUES ('delete', old.id, {old}); END")
        execute(f"CREATE TRIGGER IF NOT EXISTS {name}_update AFTER UPDATE ON {table} BEGIN INSERT INTO {name}({name}, rowid, {cols}) VALUES ('delete', old.id, {old}); INSERT INTO {name}(rowid, {cols}) VALUES (new.id, {new}); END")
        execute(f"INSERT INTO {name}({name}) VALUES ('rebuild')")


def drop_indexes(execute):
    for name in ("record_search", "message_search"):
        for event in ("insert", "delete", "update"):
            execute(f"DROP TRIGGER IF EXISTS {name}_{event}")
        execute(f"DROP TABLE IF EXISTS {name}")


def is_fts_table(name):
    return any(name == prefix or name.startswith(prefix + "_") for prefix in ("record_search", "message_search"))


def literal_query(value):
    return '"' + value.replace('"', '""') + '"'
