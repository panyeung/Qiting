#!/usr/bin/env bash
# Assemble the rendered, indexed frames with the project's original 3.2 sound files.
set -euo pipefail
frames="${REEL:-artifacts/reel}"
dest="${1:-artifacts/Qiting-Lakeside.mp4}"
font="${FONT:-/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc}"
title=""
if [ -f "$font" ]; then
  title="drawtext=fontfile='$font':text='湖 畔 一 日':x=(w-tw)/2:y=h*.818:fontsize=h*.053:fontcolor=white:shadowcolor=black@0.56:shadowx=1:shadowy=2:alpha='min(1,max(0,min((t-0.7)/0.8,(5.6-t)/0.8)))',drawtext=fontfile='$font':text='M O C H I    &    P O C H I':x=(w-tw)/2:y=h*.897:fontsize=h*.018:fontcolor=white:shadowcolor=black@0.5:shadowy=1:alpha='min(1,max(0,min((t-1)/0.8,(5.6-t)/0.8)))',drawtext=fontfile='$font':text='栖  庭':x=(w-tw)/2:y=h*.829:fontsize=h*.049:fontcolor=white:shadowcolor=black@0.44:shadowy=2:alpha='min(1,max(0,min((t-55)/1,(59.6-t)/.7)))',"
fi
for n in $(seq 0 1439); do f=$(printf "%04d.jpg" "$n"); [ -s "$frames/$f" ] || { echo "Missing $f";exit 1; };done
ffmpeg -nostdin -loglevel error -y -framerate 24 -i "$frames/%04d.jpg" -stream_loop -1 -i assets/audio/spring.mp3 -i assets/audio/dusk.mp3 \
  -filter_complex "[1:a]volume=0.20,afade=t=in:st=0:d=1.5,afade=t=out:st=56:d=4[s];[2:a]volume=0.89,afade=t=in:st=0:d=1.4,afade=t=out:st=45:d=3,adelay=5100:all=1[m];[s][m]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.94[a]" \
  -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,eq=contrast=1.045:saturation=1.035,vignette=PI/6,${title}fade=t=in:st=0:d=0.8,fade=t=out:st=58.7:d=1.3" \
  -map 0:v -map "[a]" -t 60 -c:v libx264 -preset fast -threads 4 -crf 16 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -movflags +faststart "$dest"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration "$dest"
