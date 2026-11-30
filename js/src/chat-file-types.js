const textExtensions = [
    'txt', 'md', 'csv', 'json', 'py', 'js', 'ts', 'jsx', 'tsx', 'html', 'css',
    'sql', 'yaml', 'yml', 'xml', 'sh', 'toml', 'log',
];

export const fileTypes = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    pdf: 'application/pdf',
    ...Object.fromEntries(textExtensions.map(extension => [extension, 'text/plain'])),
};
