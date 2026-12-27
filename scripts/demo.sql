INSERT OR IGNORE INTO orders (id,placed_at,status,name,email,phone,postal,address,gift,message,shipping,total,paid_at)
VALUES
('1048',datetime('now','-1 hour'),'ready','佐藤 みずき','mizuki@example.com','09000000000','1500001','東京都渋谷区（デモ）',0,'',550,4830,datetime('now','-59 minutes')),
('1046',datetime('now','-4 hours'),'ready','中村 あおい','aoi@example.com','09000000000','1500001','東京都渋谷区（デモ）',1,'お誕生日おめでとう。ゆっくり編んでね。',0,8090,datetime('now','-239 minutes')),
('1045',datetime('now','-7 hours'),'ready','小林 はる','haru@example.com','09000000000','1500001','東京都渋谷区（デモ）',0,'',0,7360,datetime('now','-419 minutes')),
('1043',datetime('now','-2 days'),'shipped','加藤 りん','rin@example.com','09000000000','1500001','東京都渋谷区（デモ）',0,'',550,4230,datetime('now','-2 days')),
('1041',datetime('now','-4 days'),'delivered','渡辺 そら','sora@example.com','09000000000','1500001','東京都渋谷区（デモ）',0,'',0,7460,datetime('now','-4 days'));

INSERT OR IGNORE INTO order_lines (id,order_id,product_id,name,photo,color,price,quantity,packed) VALUES
(101,'1048','marron','くまのマロン','/art/marron.webp','マロン',4280,1,0),
(102,'1046','marron','くまのマロン','/art/marron.webp','マロン',4280,1,1),
(103,'1046','pino','ひよこのピノ','/art/pino.webp','たんぽぽ',3480,1,0),
(104,'1045','soda','くじらのソーダ','/art/soda.webp','そらいろ',3680,2,0),
(105,'1043','nagi','ペンギンのなぎ','/art/nagi.webp','あいいろ',3680,1,1),
(106,'1041','beni','きのこのベニ','/art/beni.webp','べに',3980,1,1),
(107,'1041','sumire','たこのすみれ','/art/sumire.webp','すみれ',3480,1,1);

INSERT OR IGNORE INTO consultations VALUES ('demo-1',datetime('now'),'rin@example.com','マロンの頭を編んでいます。増し目の場所を教えてください。',NULL,0),('demo-2',datetime('now'),'sora@example.com','わの作り目がゆるくなってしまいます。',NULL,0);
