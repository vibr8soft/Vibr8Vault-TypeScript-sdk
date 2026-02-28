export class Vibr8VaultError extends Error {
  status: number;
  response: Response;

  constructor(message: string, status: number, response: Response) {
    super(message);
    this.name = 'Vibr8VaultError';
    this.status = status;
    this.response = response;
  }
}
