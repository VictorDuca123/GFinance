-- V3: fornecedor obrigatório na saída, descrição opcional,
-- nova tabela de idempotência e tabela de usuários do login.

-- 1) Saída: descrição opcional e fornecedor obrigatório
ALTER TABLE saida DROP CHECK chk_saida_descricao;
ALTER TABLE saida MODIFY descricao VARCHAR(255) NULL;
ALTER TABLE saida MODIFY id_fornecedor BIGINT NOT NULL;

-- 2) Idempotência: troca a tabela antiga pela nova
DROP TABLE chave_idempotencia;

CREATE TABLE idempotency_keys (
                                  idempotency_key VARCHAR(64)  NOT NULL,
                                  route           VARCHAR(100) NOT NULL,
                                  response_status INT          NOT NULL,
                                  response_body   MEDIUMTEXT   NOT NULL,
                                  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
                                  CONSTRAINT pk_idempotency_keys PRIMARY KEY (idempotency_key, route)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_idempotency_keys_created_at ON idempotency_keys (created_at);

-- 3) Usuários do login
CREATE TABLE app_users (
                           id              BIGINT       NOT NULL AUTO_INCREMENT,
                           username        VARCHAR(50)  NOT NULL,
                           password_hash   VARCHAR(100) NOT NULL,
                           active          BOOLEAN      NOT NULL DEFAULT TRUE,
                           failed_attempts INT          NOT NULL DEFAULT 0,
                           locked_until    DATETIME     NULL,
                           created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
                           CONSTRAINT pk_app_users PRIMARY KEY (id),
                           CONSTRAINT uk_app_users_username UNIQUE (username),
                           CONSTRAINT chk_app_users_failed_attempts CHECK (failed_attempts >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;