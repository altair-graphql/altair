import path from 'path';

export const resolveProtocolFilePath = (
  requestDirectory: string,
  pathname: string
) => {
  let decodedPathname: string;
  try {
    decodedPathname = decodeURIComponent(pathname);
  } catch {
    throw new Error('Invalid encoded protocol path');
  }

  const rootPath = path.resolve(requestDirectory);
  const relativePath = decodedPathname
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');
  const resolvedPath = path.resolve(rootPath, relativePath);

  if (
    resolvedPath !== rootPath &&
    !resolvedPath.startsWith(`${rootPath}${path.sep}`)
  ) {
    throw new Error('Protocol path is outside the distribution directory');
  }

  return resolvedPath;
};
