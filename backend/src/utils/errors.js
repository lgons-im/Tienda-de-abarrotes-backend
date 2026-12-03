class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
module.exports = {
  HttpError,
  badRequest: m => new HttpError(400, m),
  unauthorized: m => new HttpError(401, m),
  forbidden: m => new HttpError(403, m),
  notFound: m => new HttpError(404, m),
  conflict: m => new HttpError(409, m),
};
