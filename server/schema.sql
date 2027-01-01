CREATE TABLE IF NOT EXISTS workflows (
  id VARCHAR(80) PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  definition JSON NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS workflow_versions (
  id VARCHAR(36) PRIMARY KEY,
  workflow_id VARCHAR(80) NOT NULL,
  definition JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (workflow_id) REFERENCES workflows(id)
);
CREATE TABLE IF NOT EXISTS executions (
  id VARCHAR(36) PRIMARY KEY,
  workflow_name VARCHAR(200) NOT NULL,
  status ENUM('success','failed') NOT NULL,
  duration_ms INT UNSIGNED NOT NULL,
  result JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS execution_steps (
  execution_id VARCHAR(36) NOT NULL,
  step_number SMALLINT UNSIGNED NOT NULL,
  node_id VARCHAR(100) NOT NULL,
  status ENUM('success','failed','skipped') NOT NULL,
  duration_ms INT UNSIGNED NOT NULL,
  output JSON NOT NULL,
  error_message VARCHAR(500),
  PRIMARY KEY (execution_id,step_number),
  FOREIGN KEY (execution_id) REFERENCES executions(id) ON DELETE CASCADE
);
