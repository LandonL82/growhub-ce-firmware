// Host substitutes only; the renderer itself is extracted from webserver.c.
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdarg.h>
#include "config.h"
#include "sensors.h"
#include "schedule.h"
#include "relays.h"
#include "settings_contract.h"
typedef int esp_err_t;
typedef struct { int unused; } httpd_req_t;
#define ESP_OK 0
#define ESP_FAIL -1
#define HTTPD_RESP_USE_STRLEN -1
#define BUF_SIZE 12288
#define TAG "web-test"
#define ESP_LOGE(tag, ...) ((void)(tag), fprintf(stderr, __VA_ARGS__))
static growhub_config_t fixture;
static bool invalid_sensor;
static bool manual_pump;
static esp_err_t httpd_resp_set_type(httpd_req_t *r, const char *v) { (void)r; (void)v; return 0; }
static esp_err_t httpd_resp_set_hdr(httpd_req_t *r, const char *k, const char *v) { (void)r; (void)k; (void)v; return 0; }
static esp_err_t httpd_resp_send_chunk(httpd_req_t *r, const char *b, int n) {
    (void)r;
    if (b) { if (n == HTTPD_RESP_USE_STRLEN) n = (int)strlen(b); fwrite(b, 1, (size_t)n, stdout); }
    return 0;
}
static void httpd_resp_send_500(httpd_req_t *r) { (void)r; abort(); }
const growhub_config_t *config_get(void) { return &fixture; }
const char *config_get_mac_str(void) { return "000000000001"; }
sensor_reading_t sensors_read(void) { return (sensor_reading_t){.temperature=23.4f,.humidity=58,.light=180,.temp_valid=!invalid_sensor}; }
uint8_t relays_get_bitmask(void) { return 9; }
relay_mode_t relays_get_mode(void) { return RELAY_MODE_AUTO; }
relay_mode_t relays_get_outlet_mode(int id) { return manual_pump ? RELAY_MODE_MANUAL : id < 3 ? RELAY_MODE_AUTO : RELAY_MODE_MANUAL; }
static bool wifi_is_connected(void) { return true; }
static bool wifi_is_ap_active(void) { return true; }
static bool wifi_is_in_recovery_mode(void) { return false; }
static const char *wifi_get_sta_ip(void) { return "192.0.2.1"; }
static bool mqtt_is_connected(void) { return false; }
static void esp_wifi_sta_get_rssi(int *rssi) { *rssi=-52; }
static bool time_sync_sntp_unhealthy(void) { return false; }
bool schedule_time_sync_required(void) { return false; }
bool schedule_sensor_data_unavailable(void) { return invalid_sensor; }
const char *schedule_get_outlet_summary(int id) { return id < 3 ? "06:00–22:00; humidity / temperature" : ""; }
int schedule_get_outlets(outlet_sched_t *out, int max) {
    for (int i=0;i<max;i++) {
        out[i]=(outlet_sched_t){.id=i+1,.condition_count=4};
        out[i].conditions[0]=(sched_condition_t){.type=SCHED_COND_TIME_WINDOW,.start="06:00",.end="22:00"};
        out[i].conditions[1]=(sched_condition_t){.type=SCHED_COND_RH_HIGH_BAND,.low=55,.high=65};
        out[i].conditions[2]=(sched_condition_t){.type=SCHED_COND_TEMP_HIGH_BAND_C,.low=24,.high=27};
        out[i].conditions[3]=(sched_condition_t){.type=SCHED_COND_INTERVAL,.run_mins=15,.every_hrs=4,.has_window=true,.window_start="06:00",.window_end="22:00"};
    }
    return max;
}
int schedule_pump_next_run_secs(int id) { (void)id; return 3600; }
bool schedule_pump_is_running(int id) { (void)id; return false; }
bool schedule_pump_run_now_allowed(int id) { return relays_get_outlet_mode(id) == RELAY_MODE_AUTO; }
static void fmt_time_12h(char *b, size_t n, int src) { (void)src; snprintf(b,n,"1:22 PM"); }
static void fmt_uptime(char *b, size_t n) { snprintf(b,n,"3d 4h"); }
#include "web_ui_under_test.h"
int main(int argc, char **argv) {
    invalid_sensor=argc>1 && !strcmp(argv[1],"invalid");
    manual_pump=argc>1 && !strcmp(argv[1],"manual-pump");
    strcpy(fixture.device_name,"Greenhouse");
    strcpy(fixture.sta_ssid,"Test network");
    strcpy(fixture.ap_ssid,"GrowHub_0001");
    strcpy(fixture.timezone,TZ_TABLE[0].posix);
    fixture.keep_ap_active=1; fixture.mqtt_port=1883;
    const char *types[]={"Fan","Water Pump","Humidifier","Light"};
    const char *labels[]={"Exhaust fan","Irrigation pump","Humidifier","Grow lights"};
    for(int i=0;i<4;i++) { strcpy(fixture.relay_names[i],types[i]); snprintf(fixture.outlet_labels[i],sizeof(fixture.outlet_labels[i]),"%s",labels[i]); }
    if(argc>1 && !strcmp(argv[1],"maximum")) {
        memset(fixture.device_name,'\'',MAX_DEVICE_NAME_LEN);
        memset(fixture.sta_ssid,'\'',MAX_SSID_LEN);
        memset(fixture.mqtt_host,'\'',MAX_HOSTNAME_LEN);
        memset(fixture.sntp_primary,'\'',MAX_SNTP_HOST_LEN);
        memset(fixture.sntp_secondary,'\'',MAX_SNTP_HOST_LEN);
        for(int i=0;i<4;i++) { strcpy(fixture.relay_names[i],"Fan"); memset(fixture.outlet_labels[i],'\'',MAX_OUTLET_LABEL_LEN); }
    }
    httpd_req_t request={0};
    return root_handler(&request)==ESP_OK ? 0 : 1;
}
