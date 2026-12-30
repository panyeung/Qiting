#!/usr/bin/env bash
# Native 3840x2160 scene frames. Each independently completed five-second shot
# block is safe to reuse after an interrupted local render.
set -euo pipefail
dir="${1:-artifacts/v37}"
out="${2:-artifacts/Lakeside-UHD.mp4}"
font="${FONT:-/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc}"
mkdir -p "$dir/chunks" "$(dirname "$out")"
[ -s "$dir/render" ] || bash cinema/build.sh "$dir"
title=""
if [ -f "$font" ]; then
  title="drawtext=fontfile='$font':text='湖 畔 一 日':x=(w-tw)/2:y=h*.818:fontsize=h*.053:fontcolor=white:shadowcolor=black@0.56:shadowx=1:shadowy=2:alpha='min(1,max(0,min((t-0.7)/0.8,(5.6-t)/0.8)))',drawtext=fontfile='$font':text='M O C H I    &    P O C H I':x=(w-tw)/2:y=h*.897:fontsize=h*.018:fontcolor=white:shadowcolor=black@0.5:shadowy=1:alpha='min(1,max(0,min((t-1)/0.8,(5.6-t)/0.8)))',drawtext=fontfile='$font':text='栖  庭':x=(w-tw)/2:y=h*.829:fontsize=h*.049:fontcolor=white:shadowcolor=black@0.44:shadowy=2:alpha='min(1,max(0,min((t-55)/1,(59.6-t)/.7)))',"
fi
count(){ ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 "$1"; }
key=$(sha256sum "$dir"/{lakeside.bin,sky0.rgba,sky1.rgba,render} cinema/{*.frag,*.vert,master.sh} | sha256sum | cut -c1-16)
index="$dir/chunks/$key.txt"
: > "$index"
for start in $(seq 0 120 1320); do
 part="$dir/chunks/$key-$start.mp4"
 if [ ! -s "$part" ] || [ "$(count "$part")" != "120" ];then
   echo "Rendering $start - $((start+119))"
   LP_NUM_THREADS=${LP_NUM_THREADS:-7} "$dir/render" "$dir" 3840 "$start" "$((start+120))" 1 | \
   ffmpeg -nostdin -loglevel error -y -f rawvideo -pix_fmt rgba -framerate 24 -s 3840x2160 -i - \
     -filter_threads 2 -vf "vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setpts=PTS+$start,${title}fade=t=in:st=0:d=0.8,fade=t=out:st=58.7:d=1.3,setpts=PTS-STARTPTS" \
     -fps_mode passthrough -c:v libx264 -preset veryfast -threads 4 -crf 17 -maxrate 40M -bufsize 60M -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 "$part.tmp.mp4"
   [ "$(count "$part.tmp.mp4")" = "120" ]; mv "$part.tmp.mp4" "$part"
 fi
 printf "file '%s'\nduration 5.000000\n" "$(basename "$part")" >>"$index"
done
ffmpeg -nostdin -loglevel error -y -f concat -safe 1 -i "$index" -stream_loop -1 -i assets/audio/spring.mp3 -i assets/audio/dusk.mp3 \
 -filter_complex "[1:a]volume=0.20,afade=t=in:st=0:d=1.5,afade=t=out:st=56:d=4[s];[2:a]volume=0.89,afade=t=in:st=0:d=1.4,afade=t=out:st=45:d=3,adelay=5100:all=1[m];[s][m]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.94[a]" \
 -map 0:v -map "[a]" -t 60 -c:v copy -c:a aac -b:a 192k -movflags +faststart "$out"
[ "$(count "$out")" = "1440" ]
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration "$out"

# Do not accept a duplicated boundary frame timestamp or a truncated final GOP.
[ "$(ffprobe -v error -select_streams v:0 -show_entries stream=duration -of csv=p=0 "$out")" = "60.000000" ]
ffprobe -v error -select_streams v:0 -show_entries packet=pts_time -of csv=p=0 "$out" |
  LC_ALL=C sort -n | LC_ALL=C awk '{d=$1-(NR-1)/24; if(d<-.00001 || d>.00001) exit 1} END {if(NR!=1440) exit 1}'
