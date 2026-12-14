// Build like window-material.m. Only the Node argument boundary is simulated.
#import "../desktop/underlay.m"
#include <assert.h>

static void *windowHandle;
static NSData *geometry;

napi_status napi_get_cb_info(napi_env env, napi_callback_info info, size_t *argc,
                             napi_value *argv, napi_value *self, void **data) {
    assert(*argc == 3);
    memset(argv, 0, *argc * sizeof(*argv));
    return napi_ok;
}

napi_status napi_get_buffer_info(napi_env env, napi_value value, void **bytes, size_t *length) {
    *bytes = &windowHandle;
    *length = sizeof(windowHandle);
    return napi_ok;
}

napi_status napi_get_value_string_utf8(napi_env env, napi_value value, char *buffer,
                                       size_t capacity, size_t *length) {
    *length = geometry.length;
    if (buffer) {
        assert(capacity > *length);
        memcpy(buffer, geometry.bytes, *length);
        buffer[*length] = 0;
    }
    return napi_ok;
}

napi_status napi_get_boolean(napi_env env, bool value, napi_value *result) {
    *result = (napi_value)(uintptr_t)value;
    return napi_ok;
}

static NSDictionary *row(NSString *key, NSInteger y) {
    return @{@"id": key, @"sidebarGroup": @YES, @"style": @"clear", @"radius": @16,
             @"x": @12, @"y": @(y), @"w": @196, @"h": @32,
             @"clip": @{@"x": @0, @"y": @0, @"w": @300, @"h": @390}};
}

int main(void) {
    @autoreleasepool {
        [NSApplication sharedApplication];
        NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(-4000, -4000, 600, 400)
            styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
        window.ignoresMouseEvents = YES;
        window.alphaValue = 0.01;
        NSView *root = window.contentView;
        [root addSubview:[[NSView alloc] initWithFrame:root.bounds]];
        [window orderBack:nil];
        windowHandle = (__bridge void *)root;
        NSDictionary *anchor = row(@"region-1", 12);
        NSString *key = @"region-2";
        // Scroll a grouped row through the clip edge, remove it, then draw again.
        // AppKit may still reference the detached row on the next layout pass.
        for (int i = 0; i < 300; i++) @autoreleasepool {
            BOOL clipped = i % 3 == 1;
            BOOL removed = i % 3 == 2;
            NSArray *regions = removed ? @[anchor] : @[anchor, row(key, clipped ? 370 : 314)];
            geometry = [NSJSONSerialization dataWithJSONObject:@{@"panes": @[], @"regions": regions}
                                                        options:0 error:NULL];
            napi_value result = Apply(NULL, NULL);
            assert(result);
            [window layoutIfNeeded];
            [CATransaction flush];
            PilotUnderlay *layer = objc_getAssociatedObject(root, &association);
            assert(layer && layer.clips[@"region-1"].superview == layer.sidebarGlass.contentView);
            if (removed) {
                assert(!layer.clips[key] && !layer.regions[key]);
            } else {
                assert(layer.clips[key].superview == (clipped ? layer : layer.sidebarGlass.contentView));
                assert(layer.regions[key].window == window);
            }
        }
        [window orderOut:nil];
    }
    return 0;
}
