UPDATE products
SET photos = json_array('/art/generated-kits/' || id || '.webp')
WHERE id IN ('hello-kitty', 'cinnamoroll', 'luffy', 'chopper')
  AND json_array_length(photos) = 0;
