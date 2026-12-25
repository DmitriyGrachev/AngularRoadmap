// Готовый файл: номер версии. Его вписывает сборка: ng build --define. В ng serve его нет.
declare const RELEASE: string | undefined;

export const releaseName = typeof RELEASE === 'undefined' ? 'для разработки' : RELEASE;
