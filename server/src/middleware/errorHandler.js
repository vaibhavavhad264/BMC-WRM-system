export function errorHandler(err, _req, res, _next) {
  console.error(err.message || err);
  if (err.name === 'MulterError') {
    return res.status(400).json({ message: err.message || 'File upload failed.' });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid record identifier provided.' });
  }
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: details.join(' '), details });
  }
  if (err.code === 11000) {
    return res.status(409).json({ message: 'A record with that unique value already exists.' });
  }
  const status = err.statusCode || 500;
  res.status(status).json({ message: err.message || 'Internal server error.' });
}
