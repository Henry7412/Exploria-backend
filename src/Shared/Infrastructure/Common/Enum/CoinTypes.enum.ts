// El enum vive ahora en el dominio compartido. Se re-exporta para no romper
// los módulos que aún no fueron migrados.
export { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';
