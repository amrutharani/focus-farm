export type SqlValue = string | number | null;
export interface Connection {
    execAsync(sql: string): Promise<void>;
    runAsync(sql: string, ...params: SqlValue[]): Promise<{
        changes: number;
        lastInsertRowId: number;
    }>;
    getFirstAsync<T>(sql: string, ...params: SqlValue[]): Promise<T | null>;
    getAllAsync<T>(sql: string, ...params: SqlValue[]): Promise<T[]>;
}
export interface Database extends Connection {
    withExclusiveTransactionAsync(task: (tx: Connection) => Promise<void>): Promise<void>;
}
