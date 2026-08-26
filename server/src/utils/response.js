function success(res, data = {}, message = 'success', status = 200) {
  return res.status(status).json({ code: 0, message, data });
}

module.exports = { success };
