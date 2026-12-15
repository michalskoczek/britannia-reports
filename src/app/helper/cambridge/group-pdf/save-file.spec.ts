import { REVOKE_DELAY_MS, saveFile } from './save-file';

describe('saveFile', () => {
  beforeEach(() => jasmine.clock().install());
  afterEach(() => jasmine.clock().uninstall());

  it('clicks a temporary link to an object URL with the name, then removes it and revokes the URL later', () => {
    const blob = new Blob(['%PDF'], { type: 'application/pdf' });
    spyOn(URL, 'createObjectURL').and.returnValue('blob:test');
    const revoke = spyOn(URL, 'revokeObjectURL');
    const click = spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function (this: HTMLAnchorElement) {
      expect(document.body.contains(this)).toBeTrue();
    });

    saveFile(blob, 'Raporty_Cambridge_grupa.zip');

    expect(URL.createObjectURL).toHaveBeenCalledOnceWith(blob);
    expect(click).toHaveBeenCalledTimes(1);
    const link = click.calls.mostRecent().object as HTMLAnchorElement;
    expect(link.href).toBe('blob:test');
    expect(link.download).toBe('Raporty_Cambridge_grupa.zip');
    expect(document.body.contains(link)).toBeFalse();
    expect(revoke).not.toHaveBeenCalled();

    jasmine.clock().tick(REVOKE_DELAY_MS);

    expect(revoke).toHaveBeenCalledOnceWith('blob:test');
  });
});
