-- Só acrescenta: nenhum dado existente é alterado ou apagado.
-- Entradas e saídas parecidas com outra que alguém já conferiu e decidiu manter: não voltam a ser avisadas.
-- Tabela separada para não virar uma "edição" no histórico (o gatilho de recebimento e saida anota todo UPDATE).
CREATE TABLE duplicado_mantido (
    tipo_registro      VARCHAR(12)  NOT NULL,
    id_registro        BIGINT       NOT NULL,
    data_hora_registro TIMESTAMP(0) NOT NULL DEFAULT LOCALTIMESTAMP(0),
    CONSTRAINT pk_duplicado_mantido PRIMARY KEY (tipo_registro, id_registro),
    CONSTRAINT chk_duplicado_mantido_tipo CHECK (tipo_registro IN ('RECEBIMENTO', 'SAIDA'))
);
