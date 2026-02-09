#!/usr/bin/env python3
"""PDF를 여러 개의 이미지로 변환"""

import os
from pathlib import Path
from pdf2image import convert_from_path


def split_pdf(input_pdf, output_dir=None, dpi=200, fmt="png", first_page=None, last_page=None, poppler_path=None):
    """PDF 파일을 이미지 파일로 변환"""
    
    if not os.path.exists(input_pdf):
        raise FileNotFoundError(f"PDF 파일을 찾을 수 없습니다: {input_pdf}")
    
    pdf_name = Path(input_pdf).stem
    
    # PDF 파일명으로 폴더 생성
    if output_dir is None:
        output_dir = os.path.dirname(input_pdf) or "."
    
    output_dir = os.path.join(output_dir, pdf_name)
    os.makedirs(output_dir, exist_ok=True)
    
    print(f"변환 중: {input_pdf}")
    
    kwargs = {"dpi": dpi, "fmt": fmt}
    if first_page is not None or last_page is not None:
        kwargs["first_page"] = first_page
        kwargs["last_page"] = last_page
    if poppler_path:
        kwargs["poppler_path"] = poppler_path
    
    images = convert_from_path(input_pdf, **kwargs)
    print(f"총 페이지: {len(images)}")
    
    for idx, image in enumerate(images, 1):
        output_file = os.path.join(output_dir, f"{pdf_name}_page_{idx}.{fmt}")
        image.save(output_file, fmt.upper())
        print(f"저장됨: {output_file}")
    
    print(f"완료! {len(images)}개 이미지가 생성되었습니다.")


def main():
    print("=" * 40)
    print("PDF를 이미지로 변환")
    print("=" * 40)
    
    while True:
        input_pdf = input("\nPDF 파일 경로를 입력하세요: ").strip().strip("'\"")
        if os.path.exists(input_pdf):
            break
        print(f"❌ 파일을 찾을 수 없습니다: {input_pdf}")
        print("다시 입력해주세요.\n")
    
    print("\n변환을 시작합니다...\n")
    
    split_pdf(input_pdf=input_pdf)


if __name__ == "__main__":
    main()
