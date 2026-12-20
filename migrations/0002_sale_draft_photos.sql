-- Add private per-product photo storage. Do not apply to storefront projects.
CREATE TABLE IF NOT EXISTS sale_draft_photos (
  catalog_id TEXT NOT NULL CHECK (catalog_id IN ('sale-tcg','sale-apparel')),
  product_id TEXT NOT NULL CHECK (length(product_id) BETWEEN 1 AND 80),
  bytes BLOB NOT NULL CHECK (length(bytes) BETWEEN 45 AND 524288),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (catalog_id, product_id)
);

CREATE TRIGGER IF NOT EXISTS cleanup_removed_sale_photos
AFTER UPDATE OF payload ON catalog_drafts
WHEN NEW.id IN ('sale-tcg','sale-apparel')
BEGIN
  DELETE FROM sale_draft_photos
   WHERE catalog_id=NEW.id
     AND NOT EXISTS (SELECT 1 FROM json_each(NEW.payload,'$.products') AS p
                      WHERE json_extract(p.value,'$.id')=product_id);
END;
