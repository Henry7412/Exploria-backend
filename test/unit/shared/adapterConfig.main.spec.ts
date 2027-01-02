import {
  sanitizeMultipartBody,
  sanitizeObject,
} from '@/Shared/Infrastructure/Config/AdapterConfig.main';

describe('AdapterConfig sanitization', () => {
  it('sanitizes multipart fields in place without overflowing circular .fields or breaking file toBuffer()', async () => {
    const toBuffer = jest.fn().mockResolvedValue(Buffer.from('img'));
    const body: Record<string, any> = {};

    body.value = {
      type: 'field',
      fieldname: 'value',
      value: '  <script>hola</script>  ',
      fields: body,
    };
    body.file = {
      type: 'file',
      fieldname: 'file',
      filename: 'foto.png',
      mimetype: 'image/png',
      encoding: '7bit',
      toBuffer,
      fields: body,
    };

    const result = sanitizeMultipartBody(body);

    expect(result).toBe(body);
    expect(result.value.value).toBe('scripthola/script');
    expect(typeof result.file.toBuffer).toBe('function');
    expect(await result.file.toBuffer()).toEqual(Buffer.from('img'));
  });

  it('sanitizes JSON strings and removes dangerous Mongo/prototype keys', () => {
    const input = {
      text: '  <img onerror=alert(1)> javascript:void(0) ',
      $gt: 10,
      'nested.key': 'bad',
      safe: ['<b>ok</b>', 42],
    };

    expect(sanitizeObject(input)).toEqual({
      text: 'img alert(1) void(0)',
      safe: ['bok/b', 42],
    });
  });

  it('handles circular references in JSON objects without throwing RangeError', () => {
    const obj: Record<string, any> = { name: ' <b>Lima</b> ' };
    obj.self = obj;

    const result = sanitizeObject(obj);

    expect(result.name).toBe('bLima/b');
    expect(result.self).toBe(obj);
  });
});
