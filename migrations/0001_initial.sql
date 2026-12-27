CREATE TABLE products (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL,
  level INTEGER NOT NULL CHECK(level BETWEEN 1 AND 3), category TEXT NOT NULL,
  price INTEGER NOT NULL CHECK(price BETWEEN 50 AND 1000000), hours INTEGER NOT NULL CHECK(hours > 0),
  stock INTEGER NOT NULL CHECK(stock >= 0), visible INTEGER NOT NULL CHECK(visible IN (0,1)),
  background TEXT NOT NULL, photos TEXT NOT NULL, colors TEXT NOT NULL, recipe TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE orders (
  id TEXT PRIMARY KEY, placed_at TEXT NOT NULL, status TEXT NOT NULL
    CHECK(status IN ('pending','ready','shipped','delivered','expired')),
  name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, postal TEXT NOT NULL, address TEXT NOT NULL,
  gift INTEGER NOT NULL, message TEXT NOT NULL, shipping INTEGER NOT NULL,
  total INTEGER NOT NULL, stripe_session TEXT UNIQUE, paid_at TEXT, shipped_at TEXT, delivered_at TEXT,
  gift_packed INTEGER NOT NULL DEFAULT 0, memo TEXT NOT NULL DEFAULT ''
);
CREATE INDEX orders_status_date ON orders(status, placed_at DESC);
CREATE TABLE order_lines (
  id INTEGER PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id),
  product_id TEXT NOT NULL REFERENCES products(id), name TEXT NOT NULL, photo TEXT,
  color TEXT NOT NULL, price INTEGER NOT NULL, quantity INTEGER NOT NULL CHECK(quantity > 0),
  packed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX order_lines_order ON order_lines(order_id);

CREATE TRIGGER reserve_stock BEFORE INSERT ON order_lines
WHEN (SELECT status FROM orders WHERE id = NEW.order_id) = 'pending'
BEGIN
  UPDATE products SET stock = stock - NEW.quantity
    WHERE id = NEW.product_id AND visible = 1 AND stock >= NEW.quantity AND price = NEW.price;
  SELECT CASE WHEN changes() = 0 THEN RAISE(ABORT, 'stock_changed') END;
END;

CREATE TRIGGER release_stock AFTER UPDATE OF status ON orders
WHEN OLD.status = 'pending' AND NEW.status = 'expired'
BEGIN
  UPDATE products SET stock = stock + (
    SELECT SUM(quantity) FROM order_lines WHERE order_id = NEW.id AND product_id = products.id
  ) WHERE id IN (SELECT product_id FROM order_lines WHERE order_id = NEW.id);
END;

CREATE TABLE yarn (name TEXT PRIMARY KEY, color TEXT NOT NULL, stock INTEGER NOT NULL CHECK(stock >= 0));
CREATE TABLE consultations (
  id TEXT PRIMARY KEY, created_at TEXT NOT NULL, email TEXT NOT NULL,
  message TEXT NOT NULL, photo TEXT, resolved INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE admin_sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE TABLE rate_limits (key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires INTEGER NOT NULL);

INSERT INTO products VALUES
('marron','くまのマロン','マフラーがお気に入りの、すこし照れ屋なくま。座ったかたちに仕上がるので、棚のはしっこにもちょこんと置けます。',2,'どうぶつ',4280,8,42,1,'blue','["/art/marron-detail.webp","/art/yarn.webp","/art/stitch.webp","/art/blue-yarn.webp"]','["マロン","ミルク","そらいろ"]','[["マロン",2],["ミルク",1],["そらいろ",1]]',1),
('pino','ひよこのピノ','まるを2つ編んでつなげるだけ。はじめての一羽にぴったりです。',1,'どうぶつ',3480,4,8,1,'mint','["/art/pino.webp"]','["たんぽぽ"]','[["たんぽぽ",2]]',2),
('soda','くじらのソーダ','小さなしぶきを上げる、のんびり屋のくじらです。',1,'うみ',3680,5,31,1,'yellow','["/art/soda.webp"]','["そらいろ"]','[["そらいろ",2],["ミルク",1]]',3),
('milk','うさぎのミルク','長い耳と小さなしっぽが目印。おだやかな白いうさぎです。',2,'どうぶつ',4280,8,27,1,'pink','["/art/milk.webp"]','["ミルク"]','[["ミルク",2]]',4),
('nagi','ペンギンのなぎ','よちよち歩きが得意なペンギン。黄色い足がチャームポイントです。',1,'うみ',3680,5,19,1,'lavender','["/art/nagi.webp"]','["あいいろ"]','[["あいいろ",2],["ミルク",1]]',5),
('beni','きのこのベニ','赤いかさに白い水玉を。森ではひときわ目を引きます。',2,'もり',3980,6,24,1,'mint','["/art/beni.webp"]','["べに"]','[["べに",2],["ミルク",1]]',6),
('sumire','たこのすみれ','まあるい頭と、ちょこんと並んだ紫の足。手のひらにおさまる小さなたこです。',1,'うみ',3480,4,36,1,'yellow','["/art/sumire.webp"]','["すみれ"]','[["すみれ",2]]',7),
('moku','ひつじのもく','ふっくら編んだ毛並みが自慢。もこもこの編み方にじっくり挑戦できます。',3,'どうぶつ',5480,14,12,1,'blue','["/art/moku.webp"]','["ミルク"]','[["ミルク",3],["マロン",1]]',8),
('luna','ねこのルナ','ひなたぼっこが大好きなおっとりしたねこ。しっぽはお好みの角度につけられます。',2,'どうぶつ',4280,8,0,0,'pink','["/art/luna.webp","/art/yarn.webp"]','["グレー"]','[["グレー",2],["ミルク",1]]',9);

INSERT INTO yarn VALUES ('マロン','#c89458',86),('ミルク','#eee7dc',64),('そらいろ','#79aecd',48),('たんぽぽ','#e3bf55',9),('すみれ','#a28bd0',37),('べに','#bb405a',6),('グレー','#8795a9',32),('あいいろ','#465b7b',24);
