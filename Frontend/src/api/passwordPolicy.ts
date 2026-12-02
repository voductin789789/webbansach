export const maxPasswordBytes = 72;
export const minNewPasswordCharacters = 8;

export function passwordFitsBcrypt(value: string): boolean {
  return new TextEncoder().encode(value).length <= maxPasswordBytes;
}

export function newPasswordError(value: string): string | undefined {
  if (!passwordFitsBcrypt(value)) {
    return 'Mật khẩu tối đa 72 byte UTF-8.';
  }

  if ([...value].length < minNewPasswordCharacters) {
    return `Mật khẩu mới cần ít nhất ${minNewPasswordCharacters} ký tự.`;
  }

  return undefined;
}