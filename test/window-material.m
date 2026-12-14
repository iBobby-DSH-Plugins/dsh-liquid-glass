// AppKit integration test. Build with the same SDK and Node headers as the
// desktop addon, using -undefined dynamic_lookup for unused Node entry points.
#import "../desktop/underlay.m"
#include <assert.h>

@interface MaterialTestWindow : NSWindow
@property BOOL testKey;
@end
@implementation MaterialTestWindow
- (BOOL)isKeyWindow { return self.testKey; }
- (void)setActiveForTest:(BOOL)active {
    self.testKey = active;
    NSString *name = active ? NSWindowDidBecomeKeyNotification : NSWindowDidResignKeyNotification;
    [NSNotificationCenter.defaultCenter postNotificationName:name object:self];
}
@end

int main(void) {
    @autoreleasepool {
        [NSApplication sharedApplication];
        MaterialTestWindow *window = [[MaterialTestWindow alloc] initWithContentRect:NSMakeRect(0, 0, 320, 200)
            styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:YES];
        PilotGlassView *lens = [[PilotGlassView alloc] initWithFrame:NSMakeRect(0, 0, 120, 32)];
        lens.requestedStyle = NSGlassEffectViewStyleClear;
        [window.contentView addSubview:lens];
        assert(lens.style == NSGlassEffectViewStyleRegular);
        [window setActiveForTest:YES];
        assert(lens.style == NSGlassEffectViewStyleClear);
        [window setActiveForTest:NO];
        assert(lens.style == NSGlassEffectViewStyleRegular);
        lens.requestedStyle = NSGlassEffectViewStyleRegular;
        [window setActiveForTest:YES];
        assert(lens.style == NSGlassEffectViewStyleRegular);
        [window setActiveForTest:NO];
        lens.requestedStyle = NSGlassEffectViewStyleClear;
        assert(lens.style == NSGlassEffectViewStyleRegular);
        [window setActiveForTest:YES];
        assert(lens.style == NSGlassEffectViewStyleClear);
    }
    return 0;
}
