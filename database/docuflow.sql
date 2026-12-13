Tables-- DocuFlow database schema (MySQL 8+)
CREATE DATABASE IF NOT EXISTS docuflow_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE docuflow_db;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id VARCHAR(30) NULL UNIQUE,
  first_name VARCHAR(60) NOT NULL,
  last_name VARCHAR(60) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student','admin') NOT NULL DEFAULT 'student',
  course VARCHAR(100) NULL,
  year_level VARCHAR(20) NULL,
  phone VARCHAR(30) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS document_types (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(500) NOT NULL,
  requires_upload TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS document_requests (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  document_type_id INT UNSIGNED NOT NULL,
  student_id_number VARCHAR(30) NOT NULL,
  course VARCHAR(100) NOT NULL,
  year_level VARCHAR(20) NOT NULL,
  purpose VARCHAR(255) NOT NULL,
  additional_details TEXT NULL,
  status ENUM('Pending','Approved','Processing','Ready for Release','Completed','Rejected') NOT NULL DEFAULT 'Pending',
  admin_remarks TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_req_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_req_type FOREIGN KEY (document_type_id) REFERENCES document_types(id) ON DELETE RESTRICT,
  INDEX idx_req_status (status),
  INDEX idx_req_created (created_at),
  INDEX idx_req_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS request_history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_id INT UNSIGNED NOT NULL,
  changed_by INT UNSIGNED NULL,
  old_status VARCHAR(30) NULL,
  new_status VARCHAR(30) NOT NULL,
  remarks TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_hist_req FOREIGN KEY (request_id) REFERENCES document_requests(id) ON DELETE CASCADE,
  CONSTRAINT fk_hist_user FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  request_id INT UNSIGNED NULL,
  title VARCHAR(150) NOT NULL,
  message VARCHAR(500) NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_req FOREIGN KEY (request_id) REFERENCES document_requests(id) ON DELETE CASCADE,
  INDEX idx_notif_user_read (user_id, is_read)
) ENGINE=InnoDB; //

CREATE TABLE IF NOT EXISTS uploaded_documents (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_id INT UNSIGNED NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size INT UNSIGNED NOT NULL,
  extracted_text MEDIUMTEXT NULL,
  predicted_type_id INT UNSIGNED NULL,
  confidence DECIMAL(5,2) NULL,
  classification_method VARCHAR(20) NULL,
  is_confirmed TINYINT(1) NOT NULL DEFAULT 0,
  confirmed_type_id INT UNSIGNED NULL,
  confirmed_by INT UNSIGNED NULL,
  confirmed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_doc_req FOREIGN KEY (request_id) REFERENCES document_requests(id) ON DELETE CASCADE,
  CONSTRAINT fk_doc_pred FOREIGN KEY (predicted_type_id) REFERENCES document_types(id) ON DELETE SET NULL,
  CONSTRAINT fk_doc_conf FOREIGN KEY (confirmed_type_id) REFERENCES document_types(id) ON DELETE SET NULL,
  CONSTRAINT fk_doc_by FOREIGN KEY (confirmed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

INSERT IGNORE INTO document_types (name, description, requires_upload) VALUES
('Certificate of Enrollment','Official proof that you are currently enrolled for the semester.',0),
('Certificate of Grades','Certified copy of your grades for a given term.',0),
('Transcript of Records (TOR)','Complete academic record. Needed for transfers, board exams and employment.',0),
('Good Moral Certificate','Certification of good moral character and conduct from the school.',0),
('Certificate of Graduation','Certification that you have completed all degree requirements.',0),
('Certificate of Attendance','Proof that you attended classes, seminars or school activities.',0),
('Other Documents','Any other school document. Describe it in the additional details.',0);