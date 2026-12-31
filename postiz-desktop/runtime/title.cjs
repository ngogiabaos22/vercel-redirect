// Reading process.title ends Node when its (hidden) console has no title yet,
// so give it one. Only assign: redefining the property would read it.
process.title = 'Postiz';
