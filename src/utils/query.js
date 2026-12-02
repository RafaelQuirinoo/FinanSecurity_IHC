const { pool } = require("../config/database");

function query(sql, params = []) {
    return new Promise((resolve, reject) => {
        pool.query(sql, params, (error, results) => {
            if (error) return reject(error);
            resolve(results);
        });
    });
}

function transacao(operacoes) {
    return new Promise((resolve, reject) => {
        pool.getConnection((erroConexao, conexao) => {
            if (erroConexao) return reject(erroConexao);

            const q = (sql, params = []) => new Promise((res, rej) => {
                conexao.query(sql, params, (error, results) => (error ? rej(error) : res(results)));
            });
            const terminar = (error, resultado) => {
                conexao.release();
                if (error) return reject(error);
                resolve(resultado);
            };

            conexao.beginTransaction(async (erroInicio) => {
                if (erroInicio) return terminar(erroInicio);
                try {
                    const resultado = await operacoes(q);
                    conexao.commit((erroCommit) => {
                        if (erroCommit) return conexao.rollback(() => terminar(erroCommit));
                        terminar(null, resultado);
                    });
                } catch (error) {
                    conexao.rollback(() => terminar(error));
                }
            });
        });
    });
}

module.exports = query;
module.exports.transacao = transacao;
