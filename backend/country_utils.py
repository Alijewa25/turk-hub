from typing import Optional

from sqlalchemy import text


COUNTRY_CODES = {
    "az": "AZ",
    "azerbaijan": "AZ",
    "azerbaycan": "AZ",
    "azerbaýjan": "AZ",
    "әзербайжан": "AZ",
    "азербайжан": "AZ",
    "tr": "TR",
    "turkey": "TR",
    "turkiye": "TR",
    "türkiye": "TR",
    "kz": "KZ",
    "kazakhstan": "KZ",
    "kazakistan": "KZ",
    "qazaqstan": "KZ",
    "qozog‘iston": "KZ",
    "qozogʻiston": "KZ",
    "қазақстан": "KZ",
    "kg": "KG",
    "kyrgyzstan": "KG",
    "kyrgyz republic": "KG",
    "qirg'iziston": "KG",
    "qirg‘iziston": "KG",
    "qirgʻiziston": "KG",
    "qirgʻiziston": "KG",
    "кыргызстан": "KG",
    "қырғызстан": "KG",
    "uz": "UZ",
    "uzbekistan": "UZ",
    "o'zbekiston": "UZ",
    "o‘zbekiston": "UZ",
    "oʻzbekiston": "UZ",
    "ўзбекистон": "UZ",
    "qozog‘iston": "KZ",
    "qozogʻiston": "KZ",
    "tm": "TM",
    "turkmenistan": "TM",
    "türkmenistan": "TM",
    "түркменистан": "TM",
}


def normalize_country(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    if not isinstance(value, str):
        raise ValueError("Country must be a string")
    country = value.strip()
    if not country:
        return None
    return COUNTRY_CODES.get(country.casefold(), country)


def migrate_stored_country_values(engine) -> int:
    migration_name = "country-values-to-iso-alpha-2-v1"
    updated = 0

    with engine.begin() as connection:
        connection.execute(text(
            "CREATE TABLE IF NOT EXISTS app_migrations "
            "(name VARCHAR(128) PRIMARY KEY)"
        ))
        if connection.execute(
            text("SELECT 1 FROM app_migrations WHERE name = :name"),
            {"name": migration_name},
        ).first():
            return updated

        for table_name in ("users", "stories"):
            rows = connection.execute(
                text(f"SELECT id, country FROM {table_name} WHERE country IS NOT NULL")
            ).mappings()
            updates = [
                {"id": row["id"], "country": normalized}
                for row in rows
                if (normalized := normalize_country(row["country"])) != row["country"]
            ]
            if updates:
                connection.execute(
                    text(f"UPDATE {table_name} SET country = :country WHERE id = :id"),
                    updates,
                )
                updated += len(updates)

        connection.execute(
            text("INSERT INTO app_migrations (name) VALUES (:name)"),
            {"name": migration_name},
        )

    return updated
