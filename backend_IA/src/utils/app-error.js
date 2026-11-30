export class AppError extends Error {
  /** retryable indica si repetir la llamada puede resolver el fallo. */
  constructor(message, status = 400, retryable = false) {
    super(message);
    this.status = status;
    this.retryable = retryable;
  }
}
