"""Run with: python3 -m unittest discover -s database/tests -v (Compose db required)."""
import json
from pathlib import Path
import subprocess
import unittest
import uuid


ROOT = Path(__file__).resolve().parents[2]
NAMES = ["Nguyễn Văn A (Dev 1)", "Trần Thị B (Dev 2)"]
MESSAGES = [
    "Chào bạn! Hệ thống Smart Messenger đã kết nối thành công.",
    "Tuyệt vời! Chúng ta có thể chat realtime qua WebSocket và gọi AI rồi.",
]


class EncodingTest(unittest.TestCase):
    def sql(self, sql):
        # Reproduce the Docker image's latin1 client default, independently of
        # the database charset. Each imported file must declare its encoding.
        return subprocess.run(
            ["docker", "compose", "exec", "-T", "db", "sh", "-c",
             'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot '
             '--default-character-set=latin1 --batch --raw --skip-column-names'],
            input=sql, text=True, capture_output=True, check=True, cwd=ROOT,
        ).stdout.strip()

    def setUp(self):
        self.database = "encoding_test_" + uuid.uuid4().hex
        seed = (ROOT / "database/init.sql").read_text()
        self.sql(seed.replace("goc_gap_go_db", self.database))

    def tearDown(self):
        self.sql(f"DROP DATABASE `{self.database}`;")

    def query(self, sql):
        return self.sql(f"SET NAMES utf8mb4; USE `{self.database}`;\n" + sql)

    def snapshot(self):
        return self.query(
            "SELECT JSON_ARRAY(username,full_name) FROM users ORDER BY id;"
            "SELECT JSON_ARRAY(sender_id,content) FROM messages ORDER BY id;"
        )

    def test_seed_preserves_vietnamese_with_latin1_client(self):
        names = [json.loads(x) for x in self.query(
            "SELECT JSON_QUOTE(full_name) FROM users WHERE id IN (2,3) ORDER BY id;"
        ).splitlines()]
        self.assertEqual(names, NAMES)
        messages = [json.loads(x) for x in self.query(
            "SELECT JSON_QUOTE(content) FROM messages ORDER BY id;"
        ).splitlines()]
        self.assertEqual(messages, MESSAGES)

    def test_repair_is_guarded_and_repeatable(self):
        self.query(
            "UPDATE users SET full_name=CONVERT(CAST(full_name AS BINARY) USING latin1) WHERE id IN (2,3);"
            "UPDATE messages SET content=CONVERT(CAST(content AS BINARY) USING latin1);"
            "UPDATE users SET full_name='Hồ sơ riêng 😀' WHERE id=1;"
            "INSERT INTO messages(conversation_id,sender_id,content,message_type) "
            "VALUES(1,2,'Tin nhắn riêng 😀','TEXT');"
        )
        migration = (ROOT / "database/migrations/20261203_fix_seed_encoding.sql").read_text()
        migration = migration.replace("goc_gap_go_db", self.database)
        self.sql(migration)
        self.assertEqual(json.loads(self.query(
            "SELECT JSON_QUOTE(full_name) FROM users WHERE id=2;")), NAMES[0])
        self.assertEqual(json.loads(self.query(
            "SELECT JSON_QUOTE(full_name) FROM users WHERE id=3;")), NAMES[1])
        for i, message in enumerate(MESSAGES, 1):
            self.assertEqual(json.loads(self.query(
                f"SELECT JSON_QUOTE(content) FROM messages WHERE id={i};")), message)
        self.assertEqual(json.loads(self.query(
            "SELECT JSON_QUOTE(full_name) FROM users WHERE id=1;")), "Hồ sơ riêng 😀")
        self.assertEqual(json.loads(self.query(
            "SELECT JSON_QUOTE(content) FROM messages WHERE id=3;")), "Tin nhắn riêng 😀")
        # A user-renamed demo profile must survive rerunning the repair.
        self.query("UPDATE users SET full_name='Tên đã tự đổi' WHERE id=2;")
        before = self.snapshot()
        self.sql(migration)
        self.assertEqual(self.snapshot(), before)


if __name__ == "__main__":
    unittest.main()
