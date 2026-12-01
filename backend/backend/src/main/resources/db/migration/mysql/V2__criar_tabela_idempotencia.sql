CREATE TABLE chave_idempotencia (
                                    chave          VARCHAR(64) NOT NULL,
                                    tipo_registro  VARCHAR(20) NOT NULL,
                                    id_registro    BIGINT      NOT NULL,
                                    data_hora      DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
                                    CONSTRAINT pk_chave_idempotencia PRIMARY KEY (chave)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;