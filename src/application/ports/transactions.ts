export interface TransactionPort {
  run<T>(operation: () => T): T;
}
