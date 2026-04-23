-- 3D Container & Packaging Phils., Corp.
-- Inventory System Management - MySQL Schema
-- Run this in phpMyAdmin or MySQL CLI to create the database.

CREATE DATABASE IF NOT EXISTS inventory_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE inventory_db;

-- ----------------------------------------------------------
-- Users (for login)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  username       VARCHAR(64)  NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,
  password_plain VARCHAR(255) NULL,
  role           VARCHAR(20)  NOT NULL DEFAULT 'user',
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Default superadmin account: username `admin`, password `42n36nc2pbkW`
-- (bcrypt hash + plain copy so superadmin can view it from the Users page).
INSERT INTO users (username, password_hash, password_plain, role)
VALUES ('admin', '$2b$10$hvpu.DWYtEMoyArQjQx7juzqBUVgPVG03RSiaqkuu6BWSnfEBzUcS', '42n36nc2pbkW', 'superadmin')
ON DUPLICATE KEY UPDATE username = username;

-- ----------------------------------------------------------
-- Customer Items (master list of items per customer)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS customer_items (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  customer_code     VARCHAR(64)  NOT NULL,
  item_name         VARCHAR(255) NOT NULL,
  print_color       VARCHAR(64)  NOT NULL,
  parts             VARCHAR(64)  NOT NULL,
  qty_per_set       INT          NOT NULL,
  department        VARCHAR(32)  NOT NULL,
  paper_length      DECIMAL(10,2) NULL,
  paper_width       DECIMAL(10,2) NULL,
  paper_combination VARCHAR(64)  NULL,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_customer_code (customer_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------
-- Orders
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  customer_code     VARCHAR(64)  NOT NULL,
  item_name         VARCHAR(255) NOT NULL,
  category          VARCHAR(64)  NOT NULL,
  order_qty         INT          NOT NULL,
  department        VARCHAR(32)  NOT NULL,
  status            VARCHAR(16)  NOT NULL DEFAULT 'Released',
  deadline          DATETIME     NOT NULL,
  remarks           TEXT         NULL,
  paper_length      DECIMAL(10,2) NULL,
  paper_width       DECIMAL(10,2) NULL,
  paper_combination VARCHAR(64)  NULL,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at      DATETIME     NULL,
  INDEX idx_status (status),
  INDEX idx_deadline (deadline)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------
-- Order Parts (one per part per order)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_parts (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  order_id    INT          NOT NULL,
  part_name   VARCHAR(64)  NOT NULL,
  qty_needed  INT          NOT NULL,
  department  VARCHAR(32)  NOT NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_order_parts_order FOREIGN KEY (order_id)
    REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------
-- Process Status (tracks production progress per order part)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS process_status (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  order_part_id  INT          NOT NULL,
  order_id       INT          NOT NULL,
  customer_code  VARCHAR(64)  NOT NULL,
  item_name      VARCHAR(255) NOT NULL,
  part_name      VARCHAR(64)  NOT NULL,
  department     VARCHAR(32)  NOT NULL,
  qty_needed     INT          NOT NULL,
  release_qty    INT          NOT NULL DEFAULT 0,
  process1       INT          NOT NULL DEFAULT 0,
  process1_name  VARCHAR(64)  NOT NULL,
  process2       INT          NOT NULL DEFAULT 0,
  process2_name  VARCHAR(64)  NOT NULL,
  process3       INT          NOT NULL DEFAULT 0,
  process3_name  VARCHAR(64)  NOT NULL,
  process4       INT          NULL DEFAULT 0,
  process4_name  VARCHAR(64)  NULL,
  remarks        TEXT         NULL,
  is_finished    TINYINT(1)   NOT NULL DEFAULT 0,
  finished_at    DATETIME     NULL,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ps_order_part FOREIGN KEY (order_part_id)
    REFERENCES order_parts(id) ON DELETE CASCADE,
  CONSTRAINT fk_ps_order FOREIGN KEY (order_id)
    REFERENCES orders(id) ON DELETE CASCADE,
  INDEX idx_department (department),
  INDEX idx_finished (is_finished)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
