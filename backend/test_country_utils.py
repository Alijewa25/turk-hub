import unittest

from sqlalchemy import create_engine, text

from country_utils import migrate_stored_country_values


class StoredCountryMigrationTests(unittest.TestCase):
    def test_normalizes_existing_user_and_story_countries_once(self):
        engine = create_engine("sqlite://")
        try:
            with engine.begin() as connection:
                connection.execute(text(
                    "CREATE TABLE users (id INTEGER PRIMARY KEY, country VARCHAR(100))"
                ))
                connection.execute(text(
                    "CREATE TABLE stories (id INTEGER PRIMARY KEY, country VARCHAR(100))"
                ))
                connection.execute(
                    text("INSERT INTO users (id, country) VALUES (1, :country), (2, :unknown)"),
                    {"country": "Türkiye", "unknown": "legacy custom value"},
                )
                connection.execute(
                    text("INSERT INTO stories (id, country) VALUES (1, :country)"),
                    {"country": "Uzbekistan"},
                )

            self.assertEqual(migrate_stored_country_values(engine), 2)

            with engine.connect() as connection:
                user_countries = connection.execute(
                    text("SELECT country FROM users ORDER BY id")
                ).scalars().all()
                story_country = connection.execute(
                    text("SELECT country FROM stories WHERE id = 1")
                ).scalar_one()

            self.assertEqual(user_countries, ["TR", "legacy custom value"])
            self.assertEqual(story_country, "UZ")
            self.assertEqual(migrate_stored_country_values(engine), 0)
        finally:
            engine.dispose()


if __name__ == "__main__":
    unittest.main()
